import type pg from 'pg';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { can, capabilityMap } from '../domain/capabilities.js';
import type { Principal } from '../domain/authorization.js';
import type { ClaimScopeKind, RoleRecord } from '../domain/roles.js';
import type { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { PrivilegeApplier, PrivilegeChangeService } from './privilege-change-service.js';
import type { PendingPrivilegeOutcome } from './privilege-outcome.js';
import { gateRoleCreate, gateRoleUpdate, rolePrivilegeApplier } from './role-privilege.js';
import { bundleWithVisibility, writeRoleBundle } from './role-bundle.js';

/**
 * The role catalogue as an admin surface (migration 091). Roles are data: an administrator
 * creates a role, names it in both languages, sets its flags and picks its default capability
 * bundle, and it is assignable, offered and enforced from that moment — the bundle is written
 * as generated access_rules in the same transaction, so the rules engine needs no restart and
 * no code change. Every change is audit-logged with before/after.
 *
 * Guardrails: managing roles takes admin.userRoles (the same right that assigns them).
 * Raising a role to top approver, all-factories or administrator-only grant takes
 * users.delete (the Administrator), so a lower admin cannot mint a role that outranks the
 * grant rules and then hand it out. System roles cannot be deactivated; a custom role is
 * deactivated, never deleted, so history and claims keep pointing at a real row.
 */

export interface RoleInput {
  code: string;
  nameEn: string;
  nameAr: string;
  allSites: boolean;
  siteWideView: boolean;
  topApprover: boolean;
  adminGrantOnly: boolean;
  signupOffered: boolean;
  claimScope: ClaimScopeKind;
  capabilities: string[];
}

export type RoleUpdate = Omit<RoleInput, 'code'> & { active: boolean };

const CODE_PATTERN = /^[a-z][a-z0-9_]{1,59}$/;

export class RoleService {
  constructor(
    readonly pool: pg.Pool,
    readonly roles: RoleRepository,
    private readonly audit: AuditRepository,
    private readonly privilege: PrivilegeChangeService,
  ) {}

  async list(p: Principal): Promise<RoleRecord[]> {
    this.requireRoleAdmin(p);
    return this.roles.list(this.pool);
  }

  async create(p: Principal, input: RoleInput): Promise<RoleRecord | PendingPrivilegeOutcome> {
    return gateRoleCreate(this, this.privilege, p, input);
  }

  /** The create itself, inside the caller's transaction: catalogue row, bundle, audit. */
  async applyCreate(tx: pg.PoolClient, p: Principal, input: RoleInput): Promise<RoleRecord> {
    this.requireRoleAdmin(p);
    const code = input.code.trim().toLowerCase();
    if (!CODE_PATTERN.test(code)) throw invalid('Role code must be lower-case letters, digits and underscores', { code: 'format' });
    const capabilities = this.checkedCapabilities(input.capabilities);
    this.assertMayRaise(p, null, input);
    if (await this.roles.byCode(tx, code)) throw conflict('A role with this code already exists', { code: 'taken' });
    const inserted = await tx.query<{ id: string }>(
      `INSERT INTO roles (code, name_en, name_ar, all_sites, site_wide_view, top_approver,
                          admin_grant_only, signup_offered, claim_scope, sort_order, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9,
               COALESCE((SELECT max(sort_order) + 10 FROM roles), 100), $10)
       RETURNING id`,
      [code, input.nameEn.trim(), input.nameAr.trim(), input.allSites, input.siteWideView,
       input.topApprover, input.adminGrantOnly, input.signupOffered, input.claimScope, p.id],
    );
    await writeRoleBundle(tx, code, bundleWithVisibility(input.allSites, capabilities));
    const role = (await this.roles.byCode(tx, code))!;
    await this.audit.append(tx, { actorId: p.id, entity: 'role', entityId: inserted.rows[0]!.id, action: 'create', before: null, after: auditView(role) });
    return role;
  }

  async update(p: Principal, code: string, input: RoleUpdate): Promise<RoleRecord | PendingPrivilegeOutcome> {
    return gateRoleUpdate(this, this.privilege, p, code, input);
  }

  /** The update itself, inside the caller's transaction: flags, bundle, audit. */
  async applyUpdate(tx: pg.PoolClient, p: Principal, code: string, input: RoleUpdate): Promise<RoleRecord> {
    this.requireRoleAdmin(p);
    const capabilities = this.checkedCapabilities(input.capabilities);
    const before = await this.roles.byCode(tx, code);
    if (!before) throw notFound('Role not found');
    if (before.isSystem && !input.active) throw invalid('A system role cannot be deactivated', { active: 'system_role' });
    this.assertMayRaise(p, before, input);
    await tx.query(
      `UPDATE roles SET name_en = $2, name_ar = $3, active = $4, all_sites = $5, site_wide_view = $6,
              top_approver = $7, admin_grant_only = $8, signup_offered = $9, claim_scope = $10,
              updated_at = now()
        WHERE code = $1`,
      [code, input.nameEn.trim(), input.nameAr.trim(), input.active, input.allSites, input.siteWideView,
       input.topApprover, input.adminGrantOnly, input.signupOffered, input.claimScope],
    );
    await writeRoleBundle(tx, code, bundleWithVisibility(input.allSites, capabilities));
    const after = (await this.roles.byCode(tx, code))!;
    await this.audit.append(tx, { actorId: p.id, entity: 'role', entityId: before.id, action: 'update', before: auditView(before), after: auditView(after) });
    return after;
  }

  privilegeApplier(): PrivilegeApplier {
    return rolePrivilegeApplier(this, this.privilege);
  }

  private checkedCapabilities(keys: readonly string[]): string[] {
    const unique = [...new Set(keys)];
    const unknown = unique.filter((key) => !capabilityMap.get(key)?.enforced);
    if (unknown.length > 0) throw invalid('Unknown capability', { capabilities: 'unknown' });
    return unique.sort();
  }

  /** Only the Administrator may raise a role into the flags that outrank the grant rules. */
  private assertMayRaise(p: Principal, before: RoleRecord | null, input: RoleInput | RoleUpdate): void {
    if (can(p, 'users.delete')) return;
    const raised =
      (input.topApprover && !before?.topApprover) ||
      (input.allSites && !before?.allSites) ||
      (input.adminGrantOnly && !before?.adminGrantOnly);
    if (raised) throw forbidden('Only the Administrator can make a role a top approver, all-factories, or administrator-grant-only');
  }

  requireRoleAdmin(p: Principal): void {
    if (!can(p, 'admin.userRoles')) throw forbidden('Only a top approver can manage roles');
  }
}

function auditView(role: RoleRecord): {[key: string]: unknown} {
  return {
    code: role.code, nameEn: role.nameEn, nameAr: role.nameAr, active: role.active,
    allSites: role.allSites, siteWideView: role.siteWideView, topApprover: role.topApprover,
    adminGrantOnly: role.adminGrantOnly, signupOffered: role.signupOffered,
    claimScope: role.claimScope, capabilities: [...role.capabilities],
  };
}
