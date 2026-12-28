import type pg from 'pg';
import type { OidcConfig } from '../../config/oidc-config.js';
import { AccountStatus } from '../../domain/account-status.js';
import { normalizeEmail } from '../../domain/identity-text.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { OidcRepository } from '../../infrastructure/repositories/oidc-repository.js';
import type { UserRepository } from '../../infrastructure/repositories/user-repository.js';
import { unauthorized } from '../../shared/errors.js';
import type { OidcClientKind, OidcIdentity } from './oidc-types.js';

/**
 * Which Flow account a verified provider identity may sign in as (#58).
 * First sign-in links by verified email to an existing active account —
 * SSO never creates an account and never grants a role. From then on
 * the provider subject is the identity: the email must still be verified
 * (and inside the operator's allowed domains when set), an email that
 * now matches a different account is refused, and the linked account
 * must still be active. Refusals are audited against the account when
 * one is known; the caller only ever hears the same generic refusal.
 */
export interface OidcLinkingDeps {
  pool: pg.Pool;
  oidc: OidcConfig;
  repo: OidcRepository;
  users: Pick<UserRepository, 'findAuthByEmail' | 'loadPrincipal'>;
  audit: Pick<AuditRepository, 'append'>;
}

const refused = () => unauthorized('Single sign-on could not sign you in');

async function auditRefusal(
  deps: OidcLinkingDeps,
  userId: string,
  clientKind: OidcClientKind,
  reason: string,
): Promise<void> {
  await withTransaction(deps.pool, (tx) => deps.audit.append(tx, {
    actorId: userId, entity: 'user', entityId: userId,
    action: 'oidc_login_refused', before: null,
    after: { issuer: deps.oidc.issuer, client: clientKind, reason },
  })).catch(() => undefined);
}

export async function resolveOidcAccount(
  deps: OidcLinkingDeps,
  identity: OidcIdentity,
  clientKind: OidcClientKind,
): Promise<string> {
  const issuer = deps.oidc.issuer!;
  if (!identity.email || !identity.emailVerified) throw refused();
  const email = normalizeEmail(identity.email);
  const domain = email.slice(email.lastIndexOf('@') + 1);
  if (deps.oidc.allowedEmailDomains.length > 0
    && !deps.oidc.allowedEmailDomains.includes(domain)) {
    throw refused();
  }
  const record = await deps.users.findAuthByEmail(deps.pool, email);
  const linkedUserId = await deps.repo.identityUserId(deps.pool, issuer, identity.subject);
  if (linkedUserId && record && linkedUserId !== record.id) {
    await auditRefusal(deps, linkedUserId, clientKind, 'email_matches_another_account');
    throw refused();
  }
  if (linkedUserId) {
    const principal = await deps.users.loadPrincipal(deps.pool, linkedUserId);
    if (!principal) {
      await auditRefusal(deps, linkedUserId, clientKind, 'account_not_active');
      throw refused();
    }
    await deps.repo.touchIdentity(deps.pool, issuer, identity.subject);
    await auditLogin(deps, linkedUserId, clientKind);
    return linkedUserId;
  }
  if (!record || record.status !== AccountStatus.Active) throw refused();
  const userId = record.id;
  const existingSubject = await deps.repo.identityForUser(deps.pool, issuer, userId);
  if (existingSubject && existingSubject !== identity.subject) {
    await auditRefusal(deps, userId, clientKind, 'account_linked_to_another_subject');
    throw refused();
  }
  const linked = await withTransaction(deps.pool, async (tx) => {
    const inserted = await deps.repo.linkIdentity(tx, {
      issuer, subject: identity.subject, userId, email,
    });
    if (inserted) {
      await deps.audit.append(tx, {
        actorId: userId, entity: 'user', entityId: userId,
        action: 'oidc_identity_linked', before: null,
        after: { issuer, email, client: clientKind },
      });
    }
    return inserted;
  });
  if (!linked) {
    // A concurrent first sign-in linked first; it must be this account.
    const winner = await deps.repo.identityUserId(deps.pool, issuer, identity.subject);
    if (winner !== userId) throw refused();
  }
  await auditLogin(deps, userId, clientKind);
  return userId;
}

async function auditLogin(
  deps: OidcLinkingDeps,
  userId: string,
  clientKind: OidcClientKind,
): Promise<void> {
  await withTransaction(deps.pool, (tx) => deps.audit.append(tx, {
    actorId: userId, entity: 'user', entityId: userId,
    action: 'oidc_login', before: null,
    after: { issuer: deps.oidc.issuer, client: clientKind },
  }));
}
