import type { Db } from '../db/pool.js';
import type { ClaimScopeKind, RoleRecord } from '../../domain/roles.js';

/**
 * The role catalogue (migration 091): every role, its flags and its default capability
 * bundle, read from the roles and role_capabilities tables. Nothing here enumerates roles;
 * a role an administrator creates is returned by the same queries as a seeded one.
 */

interface RoleRow {
  id: string;
  code: string;
  name_en: string;
  name_ar: string;
  is_system: boolean;
  active: boolean;
  all_sites: boolean;
  site_wide_view: boolean;
  top_approver: boolean;
  skips_approval: boolean;
  admin_grant_only: boolean;
  signup_offered: boolean;
  is_default: boolean;
  claim_scope: ClaimScopeKind;
  sort_order: number;
  capabilities: string[];
  holder_count: number;
}

const ROLE_COLUMNS = `r.id, r.code, r.name_en, r.name_ar, r.is_system, r.active, r.all_sites,
  r.site_wide_view, r.top_approver, r.skips_approval, r.admin_grant_only, r.signup_offered, r.is_default,
  r.claim_scope, r.sort_order,
  COALESCE((SELECT array_agg(rc.capability ORDER BY rc.capability) FROM role_capabilities rc WHERE rc.role_code = r.code), '{}') AS capabilities,
  (SELECT count(*)::int FROM user_roles ur WHERE ur.role_id = r.id) AS holder_count`;

function toRecord(row: RoleRow): RoleRecord {
  return {
    id: row.id,
    code: row.code,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    isSystem: row.is_system,
    active: row.active,
    allSites: row.all_sites,
    siteWideView: row.site_wide_view,
    topApprover: row.top_approver,
    skipsApproval: row.skips_approval,
    adminGrantOnly: row.admin_grant_only,
    signupOffered: row.signup_offered,
    isDefault: row.is_default,
    claimScope: row.claim_scope,
    sortOrder: row.sort_order,
    capabilities: row.capabilities,
    holderCount: row.holder_count,
  };
}

export class RoleRepository {
  /** The whole catalogue in display order, inactive roles included (the settings screen shows them). */
  async list(db: Db): Promise<RoleRecord[]> {
    const r = await db.query<RoleRow>(`SELECT ${ROLE_COLUMNS} FROM roles r ORDER BY r.sort_order, r.code`);
    return r.rows.map(toRecord);
  }

  /** Active roles only: what may be assigned, offered or named on a cycle step. */
  async listActive(db: Db): Promise<RoleRecord[]> {
    const r = await db.query<RoleRow>(`SELECT ${ROLE_COLUMNS} FROM roles r WHERE r.active ORDER BY r.sort_order, r.code`);
    return r.rows.map(toRecord);
  }

  async byCode(db: Db, code: string): Promise<RoleRecord | null> {
    const r = await db.query<RoleRow>(`SELECT ${ROLE_COLUMNS} FROM roles r WHERE r.code = $1`, [code]);
    return r.rows[0] ? toRecord(r.rows[0]) : null;
  }

  /** Catalogue rows for the named codes, keyed by code. Missing codes are simply absent. */
  async mapByCodes(db: Db, codes: readonly string[]): Promise<Map<string, RoleRecord>> {
    if (codes.length === 0) return new Map();
    const r = await db.query<RoleRow>(`SELECT ${ROLE_COLUMNS} FROM roles r WHERE r.code = ANY($1::text[])`, [[...codes]]);
    return new Map(r.rows.map((row) => [row.code, toRecord(row)]));
  }

  /** Active roles whose default bundle holds a capability (the catalogue answer, not a code list). */
  async codesWithCapability(db: Db, capability: string): Promise<string[]> {
    const r = await db.query<{ role_code: string }>(
      `SELECT rc.role_code FROM role_capabilities rc JOIN roles r ON r.code = rc.role_code
        WHERE rc.capability = $1 AND r.active ORDER BY r.sort_order, r.code`,
      [capability],
    );
    return r.rows.map((x) => x.role_code);
  }

  /** The code of the default role a new account falls back to, or null when none is marked. */
  async defaultRoleCode(db: Db): Promise<string | null> {
    const r = await db.query<{ code: string }>('SELECT code FROM roles WHERE is_default AND active LIMIT 1');
    return r.rows[0]?.code ?? null;
  }
}
