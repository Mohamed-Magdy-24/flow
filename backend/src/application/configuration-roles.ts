import type pg from 'pg';
import { can, capabilityMap } from '../domain/capabilities.js';
import type { Principal } from '../domain/authorization.js';
import type { ConfigRole } from '../domain/configuration-file.js';
import type { TransferChange } from '../infrastructure/repositories/config-transfer-repository.js';
import { bundleWithVisibility, writeRoleBundle } from './role-bundle.js';

type RecordChange = (
  entity: 'role',
  key: string,
  action: TransferChange['action'],
  detail?: { [key: string]: unknown },
) => void;

const ROLE_SELECT = `SELECT r.code, r.name_en, r.name_ar, r.is_system, r.active, r.all_sites,
    r.site_wide_view, r.top_approver, r.admin_grant_only, r.signup_offered, r.is_default,
    r.claim_scope, r.sort_order,
    COALESCE((SELECT array_agg(rc.capability ORDER BY rc.capability)
                FROM role_capabilities rc WHERE rc.role_code = r.code), '{}') AS capabilities
  FROM roles r ORDER BY r.sort_order, r.code`;

interface RoleRow extends ConfigRole { isSystem: boolean }

function toRole(x: { [key: string]: unknown }): RoleRow {
  return {
    code: x.code as string, nameEn: x.name_en as string, nameAr: x.name_ar as string,
    isSystem: x.is_system as boolean, active: x.active as boolean,
    allSites: x.all_sites as boolean, siteWideView: x.site_wide_view as boolean,
    topApprover: x.top_approver as boolean, adminGrantOnly: x.admin_grant_only as boolean,
    signupOffered: x.signup_offered as boolean, isDefault: x.is_default as boolean,
    claimScope: x.claim_scope as ConfigRole['claimScope'],
    sortOrder: x.sort_order as number, capabilities: (x.capabilities as string[]) ?? [],
  };
}

/**
 * The role catalogue (#59): every role an administrator defined, with its
 * flags and capability bundle, so the copied installation can grant the
 * roles its accounts and cycle stages name. `is_system` stays behind.
 */
export async function exportRoles(pool: pg.Pool): Promise<ConfigRole[]> {
  const rows = await pool.query(ROLE_SELECT);
  return rows.rows.map((x) => {
    const { isSystem: _isSystem, ...role } = toRole(x);
    return role;
  });
}

const sameRole = (a: ConfigRole, b: ConfigRole): boolean =>
  a.nameEn === b.nameEn && a.nameAr === b.nameAr && a.active === b.active &&
  a.allSites === b.allSites && a.siteWideView === b.siteWideView &&
  a.topApprover === b.topApprover && a.adminGrantOnly === b.adminGrantOnly &&
  a.signupOffered === b.signupOffered && a.isDefault === b.isDefault &&
  a.claimScope === b.claimScope && a.sortOrder === b.sortOrder &&
  JSON.stringify([...a.capabilities].sort()) === JSON.stringify([...b.capabilities].sort());

/**
 * Lands the file's role definitions before cycles and accounts read them.
 * The role screen's guardrails hold here too: only the Administrator
 * (users.delete) may raise a role to top approver or all-factories — a file
 * asking for more than its importer may raise lands clamped, with a
 * warning, never silently stronger; a system role is never deactivated by
 * a file; capability keys this installation does not enforce are dropped
 * with a warning. A widening bundle is classified before this runs and
 * waits for a checker, exactly like a widening grant. Roles the file does
 * not mention are left exactly as they stand, and a file naming no default
 * role leaves this installation's default alone.
 */
export async function applyRoles(
  tx: pg.PoolClient,
  roles: readonly ConfigRole[],
  p: Principal,
  record: RecordChange,
  warnings: string[],
): Promise<void> {
  if (roles.length === 0) return;
  const existing = new Map<string, RoleRow>();
  for (const x of (await tx.query(ROLE_SELECT)).rows) {
    const role = toRole(x);
    existing.set(role.code, role);
  }
  const mayRaise = can(p, 'users.delete');
  for (const fileRole of roles) {
    const current = existing.get(fileRole.code);
    const unknown = [...new Set(fileRole.capabilities)]
      .filter((key) => !capabilityMap.get(key)?.enforced);
    if (unknown.length > 0) {
      warnings.push(`Role ${fileRole.code}: capability ${unknown.join(', ')} is not enforced in this installation, so it was left out of the role`);
    }
    const wanted: ConfigRole = {
      ...fileRole,
      capabilities: bundleWithVisibility(
        fileRole.allSites && (mayRaise || (current?.allSites ?? false)),
        [...new Set(fileRole.capabilities)].filter((key) => capabilityMap.get(key)?.enforced).sort(),
      ),
    };
    if (!mayRaise) {
      const clamped: string[] = [];
      if (wanted.topApprover && !(current?.topApprover ?? false)) { wanted.topApprover = current?.topApprover ?? false; clamped.push('top approver'); }
      if (wanted.allSites && !(current?.allSites ?? false)) { wanted.allSites = current?.allSites ?? false; clamped.push('all-factories'); }
      if (clamped.length > 0) {
        warnings.push(`Role ${fileRole.code}: only the Administrator can make a role ${clamped.join(' or ')}, so that part of the file was not applied`);
      }
    }
    if (current?.isSystem && !wanted.active) {
      wanted.active = true;
      warnings.push(`Role ${fileRole.code}: a system role cannot be deactivated, so it stays active`);
    }
    if (wanted.isDefault && !wanted.active) {
      wanted.isDefault = false;
      warnings.push(`Role ${fileRole.code}: an inactive role cannot be the default role, so it was not made the default`);
    }
    if (current && sameRole(current, wanted)) {
      record('role', wanted.code, 'unchanged');
      continue;
    }
    if (wanted.isDefault) {
      await tx.query('UPDATE roles SET is_default = false WHERE is_default AND code <> $1', [wanted.code]);
    }
    if (!current) {
      await tx.query(
        `INSERT INTO roles (code, name_en, name_ar, active, all_sites, site_wide_view, top_approver,
                            admin_grant_only, signup_offered, is_default, claim_scope, sort_order, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [wanted.code, wanted.nameEn, wanted.nameAr, wanted.active, wanted.allSites, wanted.siteWideView,
         wanted.topApprover, wanted.adminGrantOnly, wanted.signupOffered, wanted.isDefault,
         wanted.claimScope, wanted.sortOrder, p.id],
      );
      record('role', wanted.code, 'created');
    } else {
      await tx.query(
        `UPDATE roles SET name_en = $2, name_ar = $3, active = $4, all_sites = $5, site_wide_view = $6,
                top_approver = $7, admin_grant_only = $8, signup_offered = $9, is_default = $10,
                claim_scope = $11, sort_order = $12, updated_at = now()
          WHERE code = $1`,
        [wanted.code, wanted.nameEn, wanted.nameAr, wanted.active, wanted.allSites, wanted.siteWideView,
         wanted.topApprover, wanted.adminGrantOnly, wanted.signupOffered, wanted.isDefault,
         wanted.claimScope, wanted.sortOrder],
      );
      record('role', wanted.code, 'updated');
    }
    await writeRoleBundle(tx, wanted.code, wanted.capabilities);
    existing.set(wanted.code, { ...wanted, isSystem: current?.isSystem ?? false });
  }
}
