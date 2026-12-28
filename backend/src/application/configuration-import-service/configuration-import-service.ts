import { __ConfigurationImportService_applyDocumentTypes as __delegate_ConfigurationImportService_applyDocumentTypes } from './document-types.js';
import { __ConfigurationImportService_applyAccess as __delegate_ConfigurationImportService_applyAccess, __ConfigurationImportService_applyCycles as __delegate_ConfigurationImportService_applyCycles } from './access-and-cycles.js';
import { __ConfigurationImportService_applyAccounts as __delegate_ConfigurationImportService_applyAccounts, __ConfigurationImportService_applyCapabilities as __delegate_ConfigurationImportService_applyCapabilities, __ConfigurationImportService_applyBudgets as __delegate_ConfigurationImportService_applyBudgets } from './accounts-capabilities-and-budgets.js';
import { __ConfigurationImportService_run as __delegate_ConfigurationImportService_run, __ConfigurationImportService_applyFactories as __delegate_ConfigurationImportService_applyFactories, __ConfigurationImportService_applyDepartments as __delegate_ConfigurationImportService_applyDepartments } from './run-factories-and-departments.js';
import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import { invalid } from '../../shared/errors.js';
import type { Principal } from '../../domain/authorization.js';
import { defaultStatuses, labelStatuses, statusesForCycle, type StatusEntry } from '../../domain/document-statuses.js';
import { configurationFile, delegationKey, departmentKey, notificationMuteKey, outboundDestinationKey, paperPermissionKey, recurringKey, savedFilterKey, savedFilterShareKey, sodRuleKey, type ConfigAccount, type ConfigCycle, type ConfigDocumentType, type ConfigurationFile } from '../../domain/configuration-file.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { DocumentStatusRepository } from '../../infrastructure/repositories/document-status-repository.js';
import type { RoleClaimRepository } from '../../infrastructure/repositories/role-claim-repository.js';
import type { ConfigTransferRepository, EntityCounts, TransferChange, TransferEntity } from '../../infrastructure/repositories/config-transfer-repository.js';
import { emptyEntityCounts } from '../../infrastructure/repositories/config-transfer-repository.js';
import type { PasswordHasher } from '../ports.js';
import { CONFIG_TRANSFER_REPORT_LIMIT } from '../../shared/constants.js';
import { ENTITIES } from './run-factories-and-departments.js';
import type { ImportReport } from './run-factories-and-departments.js';
import type { PrivilegeApplier, PrivilegeChangeService } from '../privilege-change-service.js';
import { configImportPrivilegeApplier } from '../configuration-import-privilege.js';
import { requirePrivilege } from '../privilege-outcome.js';
import { applyAutomations } from '../configuration-automations.js';
import { applyEtaTaxCodes } from '../configuration-eta-tax-codes.js';
import { applyRoles } from '../configuration-roles.js';
import { applyPaperPermissions } from '../configuration-paper-permissions.js';
import { applyDelegations } from '../configuration-delegations.js';
import { applyAccessRules } from '../configuration-access-rules-import.js';
import { applyRecurringPapers } from '../configuration-recurring.js';
import { applySavedFilters } from '../configuration-saved-filters.js';
import { applyNotificationPrefs, applyOutboundDestinations, applySodRules } from '../configuration-operations.js';
import { applyNotificationMutes } from '../configuration-notification-mutes.js'; import { applyDepartmentManagers } from '../configuration-department-managers.js';

export class ConfigurationImportService {
constructor(
     readonly pool: pg.Pool, readonly audit: AuditRepository, readonly statuses: DocumentStatusRepository,
     readonly claims: RoleClaimRepository, readonly hasher: PasswordHasher,
     readonly transfers: ConfigTransferRepository, readonly privilege?: PrivilegeChangeService,
  ) {}
privilegeApplier(): PrivilegeApplier {
    return configImportPrivilegeApplier(this, requirePrivilege(this.privilege));
  }
async preview(p: Principal, body: unknown): Promise<ImportReport> {
    return this.run(p, body, true);
  }
async apply(p: Principal, body: unknown): Promise<ImportReport> {
    return this.run(p, body, false);
  }
 parse(body: unknown): ConfigurationFile {
    const parsed = configurationFile.safeParse(body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw invalid(`This is not a Flow configuration file: ${issue ? `${issue.path.join('.')} ${issue.message}` : 'invalid content'}`, { file: 'invalid' });
    }
    const file = parsed.data;
    const duplicates: string[] = [];
    const check = (name: string, keys: readonly string[]): void => {
      const seen = new Set<string>();
      for (const key of keys) {
        if (seen.has(key)) duplicates.push(`${name}: ${key}`);
        seen.add(key);
      }
    };
    check('factories', file.factories.map((f) => f.code)); check('departments', file.departments.map((d) => departmentKey(d.siteCode, d.nameEn)));
    check('cycles', file.cycles.map((c) => c.code)); check('document types', file.documentTypes.map((t) => t.code));
    check('accounts', file.accounts.map((a) => a.email));
    check('automations', (file.automations ?? []).map((a) => `${a.nameEn}\n${a.ownerEmail}`)); check('ETA tax codes', (file.etaTaxCodes ?? []).map((c) => `${c.siteCode}/${c.code}/${c.subtype}`));
    check('roles', (file.roles ?? []).map((r) => r.code)); check('paper permissions', (file.paperPermissions ?? []).map(paperPermissionKey));
    check('delegations', (file.delegations ?? []).map(delegationKey)); check('access rules', (file.accessRules ?? []).map((r) => r.code));
    check('recurring papers', (file.recurringPapers ?? []).map(recurringKey));
    check('saved filters', (file.savedFilters ?? []).map(savedFilterKey));
    check('outbound destinations', (file.outboundDestinations ?? []).map(outboundDestinationKey));
    check('separation-of-duties rules', (file.sodRules ?? []).map(sodRuleKey));
    check('notification preferences', (file.notificationPrefs ?? []).map((n) => n.email)); check('notification mutes', (file.notificationMutes ?? []).map(notificationMuteKey));
    for (const filter of file.savedFilters ?? []) {
      check(`saved filter shares ${savedFilterKey(filter)}`, filter.shares.map(savedFilterShareKey));
    }
    if ((file.roles ?? []).filter((r) => r.isDefault).length > 1) throw invalid('The file names more than one default role', { file: 'roles: default' });
    if (duplicates.length > 0) throw invalid('The file lists the same setting twice', { file: duplicates.join('; ') });
    return file;
  }
 async write(tx: pg.PoolClient, p: Principal, file: ConfigurationFile): Promise<Omit<ImportReport, 'transferId' | 'dryRun' | 'checksum'>> {
    const counts = Object.fromEntries(ENTITIES.map((e) => [e, emptyEntityCounts()])) as { [K in TransferEntity]: EntityCounts };
    const changes: TransferChange[] = [];
    const warnings: string[] = [];
    const accountsNeedingPassword: string[] = [];
    const record = (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: {[key: string]: unknown}): void => {
      counts[entity][action] += 1;
      if (changes.length < CONFIG_TRANSFER_REPORT_LIMIT) changes.push({ entity, key, action, ...(detail ? { detail } : {}) });
    };

    // Roles first: cycles name them as stage holders and accounts are granted them.
    await applyRoles(tx, file.roles ?? [], p, record, warnings);
    const factories = await this.applyFactories(tx, file, record);
    const departments = await this.applyDepartments(tx, file, factories, record, warnings);
    const cycles = await this.applyCycles(tx, file, record);
    const types = await this.applyDocumentTypes(tx, file, cycles, record, warnings);
    await this.applyAccounts(tx, p, file, { factories, departments, types }, record, warnings, accountsNeedingPassword); await applyDepartmentManagers(tx, file, departments, record, warnings); // managers after accounts: active here, factory access landed; file-created accounts are disabled and skip
    // Paper rights after accounts: a right names a person the file may have just created.
    await applyPaperPermissions(tx, file.paperPermissions ?? [], factories, p.id, record, warnings);
    // Delegations, manual rules, recurring papers and saved filters likewise name
    // people (and factories, departments, types, stages) the file may have just created.
    await applyDelegations(tx, file.delegations ?? [], p.id, record, warnings);
    await applyAccessRules(tx, file.accessRules ?? [], cycles, departments, p.id, record, warnings);
    await applyRecurringPapers(tx, file.recurringPapers ?? [], record, warnings);
    await applySavedFilters(tx, file.savedFilters ?? [], p.id, record, warnings);
    await this.applyBudgets(tx, p, file, { departments, types }, record, warnings);
    if (file.archivePolicy) {
      const before = await tx.query('SELECT auto_archive_days FROM archive_policy WHERE id = 1');
      const current = (before.rows[0]?.auto_archive_days as number | undefined) ?? 30;
      if (current === file.archivePolicy.autoArchiveDays) {
        record('archive_policy', 'autoArchiveDays', 'unchanged');
      } else {
        await tx.query(
          'UPDATE archive_policy SET auto_archive_days = $1, updated_by = $2, updated_at = now() WHERE id = 1',
          [file.archivePolicy.autoArchiveDays, p.id],
        );
        record('archive_policy', 'autoArchiveDays', 'updated', {
          from: current, to: file.archivePolicy.autoArchiveDays,
        });
      }
    }

    await applyEtaTaxCodes(tx, file.etaTaxCodes ?? [], factories, record, warnings);
    await applyAutomations(tx, file.automations ?? [], p.id, (email) => this.userIdForEmail(tx, email), record, warnings);
    // Operational settings last: destinations land pending for a local
    // approval, SoD rules only strengthen, quiet hours name accounts.
    await applyOutboundDestinations(tx, file.outboundDestinations ?? [], p.id, record, warnings);
    await applySodRules(tx, file.sodRules ?? [], record, warnings);
    await applyNotificationPrefs(tx, file.notificationPrefs ?? [], record, warnings);
    await applyNotificationMutes(tx, file.notificationMutes ?? [], record, warnings);
    return { counts, changes, warnings, accountsNeedingPassword };
  }
 async userIdForEmail(tx: pg.PoolClient, email: string): Promise<string> {
    const found = await tx.query('SELECT id FROM users WHERE lower(email) = $1', [email]);
    if (found.rows.length) return found.rows[0].id as string;
    const passwordHash = await this.hasher.hash(randomBytes(32).toString('base64url'));
    const made = await tx.query(
      `INSERT INTO users (email, full_name, password_hash, locale, status) VALUES ($1, $1, $2, 'en', 'disabled') RETURNING id`,
      [email, passwordHash],
    );
    return made.rows[0].id as string;
  }
 async insertCycle(tx: pg.PoolClient, code: string, name: string, cycle: ConfigCycle): Promise<string> {
    const w = await tx.query('INSERT INTO workflows (code, name, terminal_state) VALUES ($1, $2, $3) RETURNING id', [code, name, cycle.terminalState]);
    const id = w.rows[0].id as string;
    for (const step of cycle.steps) {
      const assigneeUserId = step.assigneeEmail ? await this.userIdForEmail(tx, step.assigneeEmail) : null;
      const viewUserIds: string[] = [];
      for (const email of step.stagePermissions.viewEmails) viewUserIds.push(await this.userIdForEmail(tx, email));
      const editUserIds: string[] = [];
      for (const email of step.stagePermissions.editEmails) editUserIds.push(await this.userIdForEmail(tx, email));
      await tx.query(
        `INSERT INTO workflow_steps (workflow_id, step_no, role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature, approval_quorum,
                                     view_role_codes, edit_role_codes, view_user_ids, edit_user_ids)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [id, step.stepNo, assigneeUserId ? null : step.roleCode, assigneeUserId, step.resolver, step.actionKind, step.returnTo, step.requiresSignature, step.approvalQuorum,
         [...step.stagePermissions.viewRoleCodes], [...step.stagePermissions.editRoleCodes], viewUserIds, editUserIds],
      );
    }
    return id;
  }
 statusListFor(type: ConfigDocumentType, steps: ConfigCycle['steps'], warnings: string[]): StatusEntry[] {
    const derived = defaultStatuses(steps.map((s) => ({ stepNo: s.stepNo })));
    const known = new Set(derived.map((d) => d.code));
    const usable = type.statuses.filter((s) => known.has(s.code));
    if (usable.length !== type.statuses.length) {
      warnings.push(`Document type ${type.code}: ${type.statuses.length - usable.length} status(es) in the file do not belong to its cycle and were dropped`);
    }
    if (usable.length !== derived.length) {
      warnings.push(`Document type ${type.code}: its status list does not match its cycle, so the list was rebuilt from the cycle`);
      // A file written before its cycle grew lists fewer statuses than the cycle now produces. The cycle
      // decides which statuses exist; the file only names the ones both agree on.
      return statusesForCycle(usable, derived);
    }
    return labelStatuses(derived, usable, []);
  }
 async inSavepoint(tx: pg.PoolClient, fn: () => Promise<void>): Promise<{ ok: true } | { ok: false }> {
    await tx.query('SAVEPOINT config_import_step');
    try {
      await fn();
      await tx.query('RELEASE SAVEPOINT config_import_step');
      return { ok: true };
    } catch {
      await tx.query('ROLLBACK TO SAVEPOINT config_import_step');
      return { ok: false };
    }
  }

  applyDocumentTypes(tx: pg.PoolClient, file: ConfigurationFile, cycles: Map<string, { id: string; steps: ConfigCycle['steps'] }>, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: {[key: string]: unknown}) => void, warnings: string[]): Promise<Map<string, string>> { return __delegate_ConfigurationImportService_applyDocumentTypes.call(this, tx, file, cycles, record, warnings); }
  applyAccess(tx: pg.PoolClient, p: Principal, account: ConfigAccount, userId: string, ctx: { siteIds: string[]; departmentId: string | null; canTopRoles: boolean; types: Map<string, string> }, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: {[key: string]: unknown}) => void, warnings: string[]): Promise<void> { return __delegate_ConfigurationImportService_applyAccess.call(this, tx, p, account, userId, ctx, record, warnings); }
  applyCycles(tx: pg.PoolClient, file: ConfigurationFile, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: {[key: string]: unknown}) => void): Promise<Map<string, { id: string; steps: ConfigCycle['steps'] }>> { return __delegate_ConfigurationImportService_applyCycles.call(this, tx, file, record); }
  applyAccounts(tx: pg.PoolClient, p: Principal, file: ConfigurationFile, refs: { factories: Map<string, { id: string }>; departments: Map<string, string>; types: Map<string, string> }, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: {[key: string]: unknown}) => void, warnings: string[], accountsNeedingPassword: string[]): Promise<void> { return __delegate_ConfigurationImportService_applyAccounts.call(this, tx, p, file, refs, record, warnings, accountsNeedingPassword); }
  applyCapabilities(tx: pg.PoolClient, p: Principal, account: ConfigAccount, userId: string, refs: { factories: Map<string, { id: string }>; departments: Map<string, string> }, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: {[key: string]: unknown}) => void, warnings: string[]): Promise<void> { return __delegate_ConfigurationImportService_applyCapabilities.call(this, tx, p, account, userId, refs, record, warnings); }
  applyBudgets(tx: pg.PoolClient, p: Principal, file: ConfigurationFile, refs: { departments: Map<string, string>; types: Map<string, string> }, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: {[key: string]: unknown}) => void, warnings: string[]): Promise<void> { return __delegate_ConfigurationImportService_applyBudgets.call(this, tx, p, file, refs, record, warnings); }
  run(p: Principal, body: unknown, dryRun: boolean): Promise<ImportReport> { return __delegate_ConfigurationImportService_run.call(this, p, body, dryRun); }
  applyFactories(tx: pg.PoolClient, file: ConfigurationFile, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: {[key: string]: unknown}) => void): Promise<Map<string, { id: string; nameEn: string; nameAr: string; address: string | null; active: boolean }>> { return __delegate_ConfigurationImportService_applyFactories.call(this, tx, file, record); }
  applyDepartments(tx: pg.PoolClient, file: ConfigurationFile, factories: Map<string, { id: string }>, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: {[key: string]: unknown}) => void, warnings: string[]): Promise<Map<string, string>> { return __delegate_ConfigurationImportService_applyDepartments.call(this, tx, file, factories, record, warnings); }
}

