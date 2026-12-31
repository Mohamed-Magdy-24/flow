import { AppError, invalid } from '../shared/errors.js';
import { claimScopeFor, SETUP_CODE_ROLE } from '../domain/role-claims.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { passwordProblems } from '../domain/password-policy.js';
import { normalizeEmail, normalizeFullName } from '../domain/identity-text.js';
import { AccountCore } from './account-core.js';
import { markGuidesPending } from './guide-state.js';

/**
 * Sign-up is the administrator's door, and only that.
 *
 * Public registration used to create an ordinary account that then had to be granted everything
 * before it could do anything: a person could sign themselves in and find an empty desk. Accounts
 * are now created by an administrator from inside, with their department, role and locations in one
 * step, and the one exception is the account that makes the first administrator possible. That
 * account is claimed with the one-time setup code the server issues at boot while no administrator
 * exists, so a new installation still has a way in and nobody else has one.
 */
export class AccountRegistrationService extends AccountCore {
  /** Returns null when the email already has an account. The caller answers the same way either way, so the response does not reveal which emails exist. */
  async register(input: {
    fullName: string;
    email: string;
    password: string;
    locale?: 'en' | 'ar' | undefined;
    activationCode: string;
  }): Promise<{ id: string; publicId: string } | null> {
    const email = normalizeEmail(input.email);
    const fullName = normalizeFullName(input.fullName);
    // The password is judged before any database work: a weak password must be refused without
    // touching the database, and the person is told which rule it broke.
    const problems = passwordProblems(input.password, { email, fullName });
    if (problems.length) throw invalid('The password is not strong enough', { password: problems[0] ?? 'weak' });
    const hash = await this.hasher.hash(input.password);
    const scope = claimScopeFor('global', {}) ?? {};
    try {
      // Sign-up is unauthenticated and writes a site-scoped row (the role claim): the auth route,
      // as the named system caller, wraps this in runAsSystem (application code must not import
      // infrastructure; see architecture.test.ts).
      return await withTransaction(this.pool, async (tx) => {
        const dup = await tx.query('SELECT id FROM users WHERE lower(email) = $1', [email]);
        if (dup.rows.length) {
          const existingId = dup.rows[0].id as string;
          await this.audit.append(tx, { actorId: existingId, entity: 'user', entityId: existingId, action: 'register_duplicate', before: null, after: null });
          return null;
        }
        // The administrator exists already: there is nothing left to claim here, and saying so
        // plainly is what stops a person retrying a code that can never work again.
        if (await this.roleClaims.isClaimed(tx, SETUP_CODE_ROLE)) {
          throw new AppError('forbidden', 'The administrator account already exists. Ask the administrator for an account.', { activationCode: 'administrator_taken' });
        }
        if (!input.activationCode || !(await this.setupCodes.matches(tx, input.activationCode))) {
          throw new AppError('forbidden', 'The setup code is missing or wrong.', { activationCode: 'setup_code_wrong' });
        }
        const r = await tx.query(
          'INSERT INTO users (email, full_name, password_hash, job_title, locale) VALUES ($1,$2,$3,NULL,$4) RETURNING id, public_id',
          [email, fullName, hash, input.locale ?? 'en'],
        );
        const userId = r.rows[0].id as string;
        await this.roleClaims.claim(tx, { roleCode: SETUP_CODE_ROLE, userId, scope });
        await tx.query('INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = $2', [userId, SETUP_CODE_ROLE]);
        await this.setupCodes.consume(tx);
        // The role is new to this account: its guide is pending from the first sign-in.
        const guides = await markGuidesPending(tx, this.notifications, userId, { gainedRoles: [SETUP_CODE_ROLE] });
        await this.audit.append(tx, {
          actorId: userId,
          entity: 'user',
          entityId: userId,
          action: 'register_administrator',
          before: null,
          after: { email, roleCode: SETUP_CODE_ROLE, pendingGuideRoles: guides.pendingGuideRoles },
        });
        return { id: userId, publicId: r.rows[0].public_id };
      });
    } catch (err) {
      // Two sign-ups with the same email at the same moment: the unique email index rejects the
      // second one. It gets the same answer as an existing account, so the race reveals nothing.
      if ((err as { code?: string }).code === '23505') return null;
      throw err;
    }
  }

  /**
   * What the sign-up form needs to know: whether there is still an administrator to create. The
   * form offers nothing else, because there is nothing else it may create.
   */
  async registrationOptions(): Promise<{ administratorAvailable: boolean }> {
    // One transaction so the caller's system GUCs are pinned (the auth route wraps this in
    // runAsSystem): the claim table is site-scoped and a bare pool query carries no tenant context.
    const claimed = await withTransaction(this.pool, (tx) => this.roleClaims.isClaimed(tx, SETUP_CODE_ROLE));
    return { administratorAvailable: !claimed };
  }
}
