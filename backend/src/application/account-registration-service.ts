import { forbidden, invalid } from '../shared/errors.js';
import { ROLE } from '../domain/roles.js';
import { claimScopeFor, SETUP_CODE_ROLE } from '../domain/role-claims.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { runAsSystem } from '../infrastructure/db/tenant-context.js';
import { passwordProblems } from '../domain/password-policy.js';
import { normalizeEmail, normalizeFullName } from '../domain/identity-text.js';
import { AccountCore } from './account-core.js';
import { markGuidesPending } from './guide-state.js';

/** Self-registration: the sign-up itself and what the sign-up form offers. */
export class AccountRegistrationService extends AccountCore {
  /** A new standard registration has no roles, no locations and no document grants: it can sign in and edit its profile, nothing else.
      It carries the department chosen at signup, so the first approval step (the department manager) can find its documents.
      A critical-role registration claims the role in the same transaction (migration 035's unique indexes decide races);
      the Administrator role also consumes the one-time setup code. */
  /** Returns null when the email already has an account. The caller answers the same way either way, so the response does not reveal which emails exist. */
  async register(input: { fullName: string; email: string; password: string; departmentId?: string | undefined; jobTitle: string; locale?: 'en' | 'ar' | undefined; roleCode?: string | undefined; siteId?: string | undefined; activationCode?: string | undefined }): Promise<{ id: string; publicId: string } | null> {
    const email = normalizeEmail(input.email);
    const fullName = normalizeFullName(input.fullName);
    const role = input.roleCode ?? ROLE.STANDARD_USER;
    // The password is judged before any database work: the catalogue lookup below is a query now
    // that roles are data, and a weak password must still be refused without touching the database.
    const problems = passwordProblems(input.password, { email, fullName });
    if (problems.length) throw invalid('The password is not strong enough', { password: problems[0] ?? 'weak' });
    const catalogue = await new RoleRepository().byCode(this.pool, role);
    // Admin-grant-only roles (CFO, GM, any catalogue role so flagged) are never
    // self-claimed at sign-up, whatever signup_offered says: a vacant top role
    // is granted by an administrator, not taken by whoever registers first.
    // The one exception is the Administrator, gated by the one-time setup
    // code below instead of by a grant (there is no administrator yet to grant it).
    if (!catalogue || !catalogue.active || !catalogue.signupOffered || (catalogue.adminGrantOnly && role !== SETUP_CODE_ROLE)) throw invalid('This role cannot be claimed at sign-up', { roleCode: 'forbidden' });
    const scope = claimScopeFor(catalogue.claimScope, { siteId: input.siteId, departmentId: input.departmentId });
    if (role === ROLE.STANDARD_USER && !input.departmentId) throw invalid('Pick a department', { departmentId: 'required' });
    const hash = await this.hasher.hash(input.password);
    try {
      // Named auth caller: sign-up is unauthenticated and reads/writes
      // site-scoped rows (department, user_sites), so it runs explicitly as
      // system instead of relying on a no-context default.
      return await runAsSystem(() => withTransaction(this.pool, async (tx) => {
        const dup = await tx.query('SELECT id FROM users WHERE lower(email) = $1', [email]);
        if (dup.rows.length) {
          const existingId = dup.rows[0].id as string;
          await this.audit.append(tx, { actorId: existingId, entity: 'user', entityId: existingId, action: 'register_duplicate', before: null, after: null });
          return null;
        }
        if (input.departmentId) {
          const dep = await tx.query('SELECT 1 FROM departments d JOIN sites s ON s.id = d.site_id WHERE d.id = $1 AND s.active', [input.departmentId]);
          if (!dep.rows.length) throw invalid('Unknown department', { departmentId: 'unknown' });
        }
        if (scope?.siteId) {
          const site = await tx.query('SELECT 1 FROM sites WHERE id = $1 AND active', [scope.siteId]);
          if (!site.rows.length) throw invalid('Unknown location', { siteId: 'unknown' });
        }
        if (role === SETUP_CODE_ROLE) {
          if (!input.activationCode || !(await this.setupCodes.matches(tx, input.activationCode))) {
            throw forbidden('The setup code is missing or wrong');
          }
        }
        const r = await tx.query('INSERT INTO users (email, full_name, password_hash, department_id, job_title, locale) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, public_id', [email, fullName, hash, input.departmentId ?? null, input.jobTitle.trim(), input.locale ?? 'en']);
        const userId = r.rows[0].id as string;
        if (scope) await this.roleClaims.claim(tx, { roleCode: role, userId, scope });
        await tx.query('INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = $2', [userId, role]);
        if (scope?.siteId) await tx.query('INSERT INTO user_sites (user_id, site_id, is_default) VALUES ($1, $2, true)', [userId, scope.siteId]);
        if (role === SETUP_CODE_ROLE) await this.setupCodes.consume(tx);
        // The claimed role is new to this account: its guide is pending from
        // the first sign-in, alongside the onboarding itself.
        const guides = await markGuidesPending(tx, this.notifications, userId, { gainedRoles: [role] });
        await this.audit.append(tx, { actorId: userId, entity: 'user', entityId: userId, action: 'register', before: null, after: { email, departmentId: input.departmentId ?? null, jobTitle: input.jobTitle.trim(), roleCode: role, siteId: scope?.siteId ?? null, pendingGuideRoles: guides.pendingGuideRoles } });
        return { id: userId, publicId: r.rows[0].public_id };
      }));
    } catch (err) {
      // Two sign-ups with the same email at the same moment: the unique email index rejects the second one.
      // It gets the same answer as an existing account, so the race does not reveal the email either.
      if ((err as { code?: string }).code === '23505') return null;
      throw err;
    }
  }

  /** What the sign-up form offers: departments and locations of active locations, and the roles whose
      claim is still free. Taken scopes are returned so the form can disable them without another call. */
  async registrationOptions(): Promise<{
    departments: { id: string; siteId: string; siteCode: string; nameEn: string; nameAr: string }[];
    sites: { id: string; code: string; nameEn: string; nameAr: string }[];
    roles: { code: string; nameEn: string; nameAr: string }[];
    takenSiteIds: string[];
    takenDepartmentIds: string[];
    administratorNeedsCode: boolean;
  }> {
    // Named auth caller, in one transaction so the system GUCs are pinned:
    // departments are site-scoped rows and a bare pool query carries no
    // tenant context for the restrictive RLS policy to admit.
    const { dep, sites, claims, catalogue } = await runAsSystem(() => withTransaction(this.pool, async (tx) => ({
      dep: await tx.query(`SELECT d.id, d.site_id, s.code AS site_code, d.name_en, d.name_ar FROM departments d JOIN sites s ON s.id = d.site_id WHERE s.active ORDER BY s.code, d.name_en`),
      sites: await tx.query('SELECT id, code, name_en, name_ar FROM sites WHERE active ORDER BY code'),
      claims: await this.roleClaims.availability(tx),
      catalogue: await new RoleRepository().listActive(tx),
    })));
    const freeSite = (sites.rows as { id: string }[]).some((x) => !claims.takenSiteIds.includes(x.id));
    const freeDepartment = (dep.rows as { id: string }[]).some((x) => !claims.takenDepartmentIds.includes(x.id));
    // Never offer an admin-grant-only role at sign-up (Administrator excepted:
    // it is offered only with the one-time setup code), even if the catalogue
    // row was edited to offer it — register() refuses it either way.
    const offered = catalogue.filter((role) => role.signupOffered && (!role.adminGrantOnly || role.code === SETUP_CODE_ROLE));
    const roles = offered.filter((role) => {
      if (role.claimScope === 'none') return true;
      if (role.claimScope === 'global') return !claims.takenGlobal.includes(role.code);
      if (role.claimScope === 'factory') return freeSite;
      return freeDepartment;
    }).map((role) => ({ code: role.code, nameEn: role.nameEn, nameAr: role.nameAr }));
    return {
      departments: dep.rows.map((x) => ({ id: x.id, siteId: x.site_id, siteCode: x.site_code, nameEn: x.name_en, nameAr: x.name_ar })),
      sites: sites.rows.map((x) => ({ id: x.id, code: x.code, nameEn: x.name_en, nameAr: x.name_ar })),
      roles,
      takenSiteIds: claims.takenSiteIds,
      takenDepartmentIds: claims.takenDepartmentIds,
      administratorNeedsCode: roles.some((x) => x.code === SETUP_CODE_ROLE),
    };
  }
}
