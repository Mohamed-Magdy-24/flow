import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type pg from 'pg';
import type { AppConfig } from '../../config/env.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { OidcRepository } from '../../infrastructure/repositories/oidc-repository.js';
import type { TotpRepository } from '../../infrastructure/repositories/totp-repository.js';
import type { UserRepository } from '../../infrastructure/repositories/user-repository.js';
import type { IntegrationSecret } from '../../infrastructure/security/integration-secret.js';
import { MS_PER_SECOND } from '../../shared/constants.js';
import { conflict, unauthorized } from '../../shared/errors.js';
import type { AuthService } from '../auth-service.js';
import type { LoginOutcome } from '../auth-service/password-and-recovery.js';
import { OidcClient } from './oidc-client.js';
import { OidcStatus, type OidcCallbackResult, type OidcClaimResult, type OidcClientKind, type OidcStart } from './oidc-types.js';
import { resolveOidcAccount } from './oidc-linking.js';

/**
 * Single sign-on sign-in (#58): disabled unless the operator configured a
 * provider; linking rules live in oidc-linking.ts. An account with
 * two-step verification still owes its code after SSO — the provider's
 * word replaces the password, not the second factor.
 */
export interface OidcServiceDeps {
  pool: pg.Pool;
  config: AppConfig;
  client: OidcClient;
  repo: OidcRepository;
  users: Pick<UserRepository, 'findAuthByEmail' | 'loadPrincipal'>;
  totp: Pick<TotpRepository, 'find' | 'createChallenge'>;
  audit: Pick<AuditRepository, 'append'>;
  auth: Pick<AuthService, 'issue'>;
  secrets: IntegrationSecret;
  digest: (value: string) => string;
  newToken: () => string;
}

const refused = () => unauthorized('Single sign-on could not sign you in');

export class OidcService {
  constructor(private readonly deps: OidcServiceDeps) {}

  private get oidc() {
    return this.deps.config.oidc;
  }

  /** What the sign-in screens may show. No provider detail beyond the label. */
  status(): { enabled: boolean; label: string | null } {
    const enabled = this.oidc.enabled && this.oidc.configured;
    return { enabled, label: enabled ? this.oidc.label : null };
  }

  private requireEnabled(): void {
    if (!this.status().enabled) throw conflict('Single sign-on is not enabled on this installation');
    if (!this.deps.secrets.available) {
      throw conflict('Single sign-on is not available on this installation');
    }
  }

  async start(clientKind: OidcClientKind, rememberMe: boolean): Promise<OidcStart> {
    this.requireEnabled();
    const discovery = await this.deps.client.discovery();
    const state = this.deps.newToken();
    const bindingSecret = this.deps.newToken();
    const nonce = this.deps.newToken();
    const codeVerifier = randomBytes(48).toString('base64url');
    const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
    await this.deps.repo.purgeExpired(this.deps.pool);
    await this.deps.repo.createTransaction(this.deps.pool, {
      stateHash: this.deps.digest(state),
      bindingHash: this.deps.digest(bindingSecret),
      clientKind,
      nonce,
      codeVerifierSealed: this.deps.secrets.seal(codeVerifier),
      rememberMe,
      expiresAt: new Date(Date.now() + this.oidc.transactionTtlSeconds * MS_PER_SECOND),
    });
    return {
      authorizationUrl: this.deps.client.authorizationUrl(discovery, { state, nonce, codeChallenge }),
      bindingSecret, expiresIn: this.oidc.transactionTtlSeconds,
    };
  }

  /**
   * The provider sent the browser back. The transaction is claimed
   * atomically first (this state works exactly once); web must also
   * present the binding cookie set at start (login-CSRF defence), while
   * mobile presents its binding secret at claim time instead.
   */
  async callback(input: { code: string; state: string; bindingSecret: string | null }): Promise<OidcCallbackResult> {
    this.requireEnabled();
    const stateHash = this.deps.digest(input.state);
    const tx = await this.deps.repo.claimTransaction(this.deps.pool, stateHash);
    if (!tx) throw refused();
    try {
      if (tx.clientKind === 'web' && !this.bindingMatches(tx.bindingHash, input.bindingSecret)) {
        throw refused();
      }
      const codeVerifier = this.deps.secrets.open(tx.codeVerifierSealed);
      if (!codeVerifier) throw refused();
      const identity = await this.deps.client.exchange({ code: input.code, codeVerifier, nonce: tx.nonce });
      const userId = await resolveOidcAccount(
        { pool: this.deps.pool, oidc: this.oidc, repo: this.deps.repo, users: this.deps.users, audit: this.deps.audit },
        identity,
        tx.clientKind,
      );
      const second = await this.deps.totp.find(this.deps.pool, userId);
      const outcomeKind = second?.enabledAt ? 'two_factor' : 'session';
      if (tx.clientKind === 'mobile') {
        await this.deps.repo.finishTransaction(this.deps.pool, stateHash, {
          status: OidcStatus.Ready,
          userId,
          outcome: outcomeKind,
          expiresAt: new Date(Date.now() + this.oidc.claimTtlSeconds * MS_PER_SECOND),
        });
        return { clientKind: 'mobile' };
      }
      await this.deps.repo.deleteTransaction(this.deps.pool, stateHash);
      return {
        clientKind: 'web',
        outcome: await this.issueOutcome(userId, outcomeKind),
        rememberMe: tx.rememberMe,
      };
    } catch {
      // A failed mobile sign-in is parked as failed so the app stops
      // waiting; a failed web sign-in leaves nothing behind. The reason
      // stays in the audit log: the route only learns which client to
      // send back, never why it failed.
      if (tx.clientKind === 'mobile') {
        await this.deps.repo.finishTransaction(this.deps.pool, stateHash, {
          status: OidcStatus.Failed,
          userId: null,
          outcome: null,
          expiresAt: new Date(Date.now() + this.oidc.claimTtlSeconds * MS_PER_SECOND),
        }).catch(() => false);
      } else {
        await this.deps.repo.deleteTransaction(this.deps.pool, stateHash).catch(() => undefined);
      }
      return { clientKind: tx.clientKind, failed: true };
    }
  }

  /** The mobile app collecting its finished sign-in with the binding secret. */
  async claim(bindingSecret: string): Promise<OidcClaimResult> {
    this.requireEnabled();
    const row = await this.deps.repo.takeClaim(this.deps.pool, this.deps.digest(bindingSecret));
    if (!row) throw refused();
    if (row.status === OidcStatus.Pending || row.status === OidcStatus.Exchanging) return { status: OidcStatus.Pending };
    if (row.status === OidcStatus.Failed || !row.userId || !row.outcome) return { status: OidcStatus.Failed };
    // The account may have been disabled while the app was away.
    const principal = await this.deps.users.loadPrincipal(this.deps.pool, row.userId);
    if (!principal) return { status: OidcStatus.Failed };
    return {
      status: OidcStatus.Ready,
      outcome: await this.issueOutcome(row.userId, row.outcome),
      rememberMe: row.rememberMe,
    };
  }

  private bindingMatches(bindingHash: string, bindingSecret: string | null): boolean {
    if (!bindingSecret) return false;
    const presented = Buffer.from(this.deps.digest(bindingSecret));
    const stored = Buffer.from(bindingHash);
    return presented.length === stored.length && timingSafeEqual(presented, stored);
  }

  /** The provider refused or the person cancelled: consume the transaction. */
  async abandon(state: string): Promise<'web' | 'mobile'> {
    this.requireEnabled();
    const stateHash = this.deps.digest(state);
    const tx = await this.deps.repo.claimTransaction(this.deps.pool, stateHash);
    if (!tx) throw refused();
    if (tx.clientKind === 'mobile') {
      await this.deps.repo.finishTransaction(this.deps.pool, stateHash, {
        status: OidcStatus.Failed, userId: null, outcome: null,
        expiresAt: new Date(Date.now() + this.oidc.claimTtlSeconds * MS_PER_SECOND),
      });
    } else {
      await this.deps.repo.deleteTransaction(this.deps.pool, stateHash);
    }
    return tx.clientKind;
  }

  private async issueOutcome(userId: string, kind: 'session' | 'two_factor'): Promise<LoginOutcome> {
    if (kind === 'two_factor') {
      const challengeToken = this.deps.newToken();
      await this.deps.totp.createChallenge(
        this.deps.pool,
        this.deps.digest(challengeToken),
        userId,
        new Date(Date.now() + this.deps.config.totp.challengeTtlSeconds * MS_PER_SECOND),
      );
      return { kind: 'two_factor', challengeToken, expiresIn: this.deps.config.totp.challengeTtlSeconds };
    }
    return { kind: 'session', pair: await this.deps.auth.issue(userId, randomUUID()) };
  }

}
