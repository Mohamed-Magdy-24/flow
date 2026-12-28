import { createHash } from 'node:crypto';
import type pg from 'pg';
import { ROLE } from '../../domain/roles.js';
import { claimScopeFor, isClaimedScope } from '../../domain/role-claims.js';
import { RoleRepository } from '../../infrastructure/repositories/role-repository.js';
import type { Principal } from '../../domain/authorization.js';
import { cycleVersionCode, type ConfigAccount, type ConfigCycle, type ConfigurationFile } from '../../domain/configuration-file.js';
import type { TransferChange, TransferEntity } from '../../infrastructure/repositories/config-transfer-repository.js';
import { ConfigurationImportService } from './configuration-import-service.js';
import { sameSteps } from './run-factories-and-departments.js';
import type { WorkflowRow } from './run-factories-and-departments.js';

export const __ConfigurationImportService_applyAccess: ConfigurationImportService['applyAccess'] = async function(this: ConfigurationImportService, tx: pg.PoolClient, p: Principal, account: ConfigAccount, userId: string, ctx: { siteIds: string[]; departmentId: string | null; canTopRoles: boolean; types: Map<string, string> }, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: {[key: string]: unknown}) => void, warnings: string[]) {
    const held = new Set(((await tx.query('SELECT r.code FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1', [userId])).rows as { code: string }[]).map((x) => x.code));
    const wanted = account.roleCodes.length > 0 ? [...new Set(account.roleCodes)] : held.size > 0 ? [] : [ROLE.STANDARD_USER];
    const catalogue = await new RoleRepository().mapByCodes(tx, wanted);
    for (const code of wanted) {
      if (held.has(code)) {
        record('access', `${account.email} role ${code}`, 'unchanged');
        continue;
      }
      const role = catalogue.get(code);
      if (!role || !role.active) {
        warnings.push(`${account.email}: the role ${code} is not in this installation's role catalogue, so it was not granted`);
        record('access', `${account.email} role ${code}`, 'skipped', { reason: 'unknown role' });
        continue;
      }
      if (!ctx.canTopRoles && role.adminGrantOnly) {
        warnings.push(`${account.email}: the top approval role ${code} was not granted, because only the Administrator grants it`);
        record('access', `${account.email} role ${code}`, 'skipped', { reason: 'top role' });
        continue;
      }
      if (isClaimedScope(role.claimScope)) {
        let scope;
        try {
          scope = claimScopeFor(role.claimScope, { siteId: ctx.siteIds.length === 1 ? ctx.siteIds[0] : undefined, departmentId: ctx.departmentId ?? undefined });
        } catch (err) {
          warnings.push(`${account.email}: the role ${code} needs a factory or a department the file does not give, so it was not granted`);
          record('access', `${account.email} role ${code}`, 'skipped', { reason: (err as Error).message });
          continue;
        }
        const claimed = await this.inSavepoint(tx, () => this.claims.claim(tx, { roleCode: code, userId, scope: scope ?? {} }));
        if (!claimed.ok) {
          warnings.push(`${account.email}: the role ${code} is already held by someone else and was not granted`);
          record('access', `${account.email} role ${code}`, 'skipped', { reason: 'role already claimed' });
          continue;
        }
      }
      await tx.query('INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = $2', [userId, code]);
      record('access', `${account.email} role ${code}`, 'created');
    }

    const currentSites = new Set(((await tx.query('SELECT site_id FROM user_sites WHERE user_id = $1', [userId])).rows as { site_id: string }[]).map((x) => x.site_id));
    for (const siteId of ctx.siteIds) {
      if (currentSites.has(siteId)) {
        record('access', `${account.email} factory ${siteId}`, 'unchanged');
        continue;
      }
      await tx.query('INSERT INTO user_sites (user_id, site_id, is_default, assigned_by) VALUES ($1, $2, $3, $4) ON CONFLICT (user_id, site_id) DO NOTHING', [
        userId,
        siteId,
        currentSites.size === 0,
        p.id,
      ]);
      currentSites.add(siteId);
      record('access', `${account.email} factory ${siteId}`, 'created');
    }

    const currentTypes = new Set(((await tx.query('SELECT doc_type_id FROM user_type_grants WHERE user_id = $1', [userId])).rows as { doc_type_id: string }[]).map((x) => x.doc_type_id));
    for (const code of account.typeCodes) {
      const typeId = ctx.types.get(code);
      if (!typeId) {
        warnings.push(`${account.email}: the document type ${code} is not in this installation, so it was not granted`);
        record('access', `${account.email} type ${code}`, 'skipped', { reason: 'unknown document type' });
        continue;
      }
      if (currentTypes.has(typeId)) {
        record('access', `${account.email} type ${code}`, 'unchanged');
        continue;
      }
      await tx.query('INSERT INTO user_type_grants (user_id, doc_type_id, granted_by) VALUES ($1, $2, $3) ON CONFLICT (user_id, doc_type_id) DO NOTHING', [userId, typeId, p.id]);
      currentTypes.add(typeId);
      record('access', `${account.email} type ${code}`, 'created');
    }
  };

export const __ConfigurationImportService_applyCycles: ConfigurationImportService['applyCycles'] = async function(this: ConfigurationImportService, tx: pg.PoolClient, file: ConfigurationFile, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: {[key: string]: unknown}) => void) {
    const workflows = new Map<string, WorkflowRow>();
    const steps = new Map<string, ConfigCycle['steps']>();
    for (const x of (await tx.query('SELECT id, code, name, terminal_state FROM workflows')).rows) {
      workflows.set(x.code as string, { id: x.id as string, name: x.name as string, terminalState: x.terminal_state as string, steps: [] });
      steps.set(x.id as string, []);
    }
    for (const x of (await tx.query(`SELECT ws.workflow_id, ws.step_no, ws.role_code, u.email AS assignee_email, ws.resolver, ws.action_kind, ws.return_to, ws.requires_signature, ws.approval_quorum,
        ws.view_role_codes, ws.edit_role_codes, COALESCE((SELECT array_agg(u2.email ORDER BY u2.email) FROM users u2 WHERE u2.id = ANY(ws.view_user_ids)), '{}') AS view_emails,
        COALESCE((SELECT array_agg(u3.email ORDER BY u3.email) FROM users u3 WHERE u3.id = ANY(ws.edit_user_ids)), '{}') AS edit_emails
        FROM workflow_steps ws LEFT JOIN users u ON u.id = ws.assignee_user_id ORDER BY ws.workflow_id, ws.step_no`)).rows) {
      steps.get(x.workflow_id as string)?.push({
        stepNo: x.step_no as number,
        roleCode: (x.role_code as string | null) ?? null,
        assigneeEmail: (x.assignee_email as string | null) ?? null,
        resolver: x.resolver as ConfigCycle['steps'][number]['resolver'],
        actionKind: x.action_kind as ConfigCycle['steps'][number]['actionKind'],
        returnTo: x.return_to as ConfigCycle['steps'][number]['returnTo'],
        requiresSignature: x.requires_signature as boolean,
        approvalQuorum: (x.approval_quorum as number | null) ?? 1,
        stagePermissions: {
          viewRoleCodes: (x.view_role_codes as string[] | null) ?? [], editRoleCodes: (x.edit_role_codes as string[] | null) ?? [],
          viewEmails: (x.view_emails as string[] | null) ?? [], editEmails: (x.edit_emails as string[] | null) ?? [],
        },
      });
    }
    for (const workflow of workflows.values()) workflow.steps = steps.get(workflow.id) ?? [];

    const target = new Map<string, { id: string; steps: ConfigCycle['steps'] }>();
    for (const cycle of file.cycles) {
      const current = workflows.get(cycle.code);
      if (!current) {
        const id = await this.insertCycle(tx, cycle.code, cycle.name, cycle);
        workflows.set(cycle.code, { id, name: cycle.name, terminalState: cycle.terminalState, steps: cycle.steps });
        target.set(cycle.code, { id, steps: cycle.steps });
        record('cycle', cycle.code, 'created');
        continue;
      }
      if (current.terminalState === cycle.terminalState && sameSteps(current.steps, cycle.steps)) {
        target.set(cycle.code, { id: current.id, steps: current.steps });
        record('cycle', cycle.code, 'unchanged');
        continue;
      }
      // Papers already in review point at the cycle they started with, so a changed cycle becomes a new
      // version and the version's code is derived from its content: reading the same file again reuses it.
      const fingerprint = createHash('sha256').update(JSON.stringify([cycle.terminalState, cycle.steps])).digest('hex').slice(0, 12);
      const versionCode = cycleVersionCode(cycle.code, fingerprint);
      const version = workflows.get(versionCode);
      if (version) {
        target.set(cycle.code, { id: version.id, steps: version.steps });
        record('cycle', cycle.code, 'unchanged', { versionCode });
        continue;
      }
      const id = await this.insertCycle(tx, versionCode, cycle.name, cycle);
      workflows.set(versionCode, { id, name: cycle.name, terminalState: cycle.terminalState, steps: cycle.steps });
      target.set(cycle.code, { id, steps: cycle.steps });
      record('cycle', cycle.code, 'created', { newVersionOf: cycle.code, versionCode });
    }
    return target;
  };
