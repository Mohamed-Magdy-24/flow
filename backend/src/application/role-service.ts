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
    await this.writeBundle(tx, code, this.bundleFor(input, capabilities));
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
    await this.writeBundle(tx, code, this.bundleFor(input, capabilities));
    const after = (await this.roles.byCode(tx, code))!;
    await this.audit.append(tx, { actorId: p.id, entity: 'role', entityId: before.id, action: 'update', before: auditView(before), after: auditView(after) });
    return after;
  }

  privilegeApplier(): PrivilegeApplier {
    return rolePrivilegeApplier(this, this.privilege);
  }

  /**
   * The bundle is the catalogue; the generated cap:* access_rules are its enforcement.
   * Rewriting both in one transaction keeps the settings screen and the rules engine in step.
   * Manual rules on the role are untouched.
   */
  private async writeBundle(tx: pg.PoolClient, code: string, capabilities: readonly string[]): Promise<void> {
    await tx.query('DELETE FROM role_capabilities WHERE role_code = $1', [code]);
    await tx.query(
      `DELETE FROM access_rules WHERE origin = 'generated' AND subject_kind = 'role'
         AND subject_role_code = $1 AND code LIKE 'cap:%'`,
      [code],
    );
    if (capabilities.length === 0) return;
    await tx.query(
      'INSERT INTO role_capabilities (role_code, capability) SELECT $1, unnest($2::text[])',
      [code, [...capabilities]],
    );
    await tx.query(
      `INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin, note)
       SELECT 'cap:' || cap || ':role:' || $1, 'role', $1, cap, 'global', 'allow', 'generated',
              'Held by the position role by default'
         FROM unnest($2::text[]) AS cap`,
      [code, [...capabilities]],
    );
  }

  /**
   * An all-factories role reaches both factories through the visibility
   * capability; the flag alone granted nothing, so the bundle always carries it
   * while the flag is on, whatever the checkboxes said.
   */
  private bundleFor(input: RoleInput | RoleUpdate, capabilities: readonly string[]): string[] {
    return input.allSites && !capabilities.includes('visibility.otherFactories')
      ? [...capabilities, 'visibility.otherFactories'].sort()
      : [...capabilities];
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
