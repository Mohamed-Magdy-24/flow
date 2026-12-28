import { createHash } from 'node:crypto';
import type pg from 'pg';
import { forbidden } from '../shared/errors.js';
import { can } from '../domain/capabilities.js';
import type { Principal } from '../domain/authorization.js';
import { CONFIG_FORMAT, CONFIG_VERSION, type ConfigAccount, type ConfigBudget, type ConfigCapability, type ConfigCycle, type ConfigDocumentType, type ConfigurationFile, type ConfigStatus } from '../domain/configuration-file.js';
import type { StatusEntry } from '../domain/document-statuses.js';
import { formSchemaDef } from '../domain/form-schema.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DocumentStatusRepository } from '../infrastructure/repositories/document-status-repository.js';
import { ConfigTransferStatus, type ConfigTransferRepository } from '../infrastructure/repositories/config-transfer-repository.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { GLOBAL_SITE } from '../shared/constants.js';
import { exportAutomations } from './configuration-automations.js';
import { exportEtaTaxCodes } from './configuration-eta-tax-codes.js'; import { exportRoles } from './configuration-roles.js'; import { exportPaperPermissions } from './configuration-paper-permissions.js';
import { exportDelegations } from './configuration-delegations.js'; import { exportAccessRules } from './configuration-access-rules.js'; import { exportRecurringPapers } from './configuration-recurring.js'; import { exportSavedFilters } from './configuration-saved-filters.js';
import { exportNotificationPrefs, exportOutboundDestinations, exportSodRules } from './configuration-operations.js';
import { exportNotificationMutes } from './configuration-notification-mutes.js';
export interface ExportedConfiguration {
  file: ConfigurationFile;
  /** The exact bytes of the file, so the download and its checksum are the same thing. */
  json: string; checksum: string; transferId: string;
}
export const checksumOf = (text: string): string => createHash('sha256').update(text).digest('hex');
/**
 * Writes the whole configuration out as one file: factories, departments with their managers by email, cycles, document types
 * with their fields and status lists, active accounts with their roles, factories, type grants and
 * capability overrides, the department budgets, the ETA tax codes, the role definitions with their capability bundles, the paper rights each person holds, the live delegations, the manual access rules, the recurring papers, the saved filters, the outbound destinations (approval never travels), the separation-of-duties rules, the notification quiet hours and the notification mutes (critical events excluded); the demo tenant (#51) never travels.
 */
export class ConfigurationExportService {
  constructor(
    private readonly pool: pg.Pool, private readonly audit: AuditRepository,
    private readonly statuses: DocumentStatusRepository, private readonly transfers: ConfigTransferRepository,
  ) {}
  async export(p: Principal): Promise<ExportedConfiguration> {
    if (!can(p, 'admin.configTransfer')) throw forbidden('Only a top approver can export the configuration');
    const file = await this.build();
    const json = JSON.stringify(file, null, 2);
    const checksum = checksumOf(json);
    const counts = { factories: file.factories.length, departments: file.departments.length, departmentManagers: file.departments.filter((d) => d.managerEmail).length, cycles: file.cycles.length, documentTypes: file.documentTypes.length, accounts: file.accounts.length, budgets: file.budgets.length,
      automations: file.automations?.length ?? 0, etaTaxCodes: file.etaTaxCodes?.length ?? 0, roles: file.roles?.length ?? 0, paperPermissions: file.paperPermissions?.length ?? 0, delegations: file.delegations?.length ?? 0,
      accessRules: file.accessRules?.length ?? 0, recurringPapers: file.recurringPapers?.length ?? 0, savedFilters: file.savedFilters?.length ?? 0,
      outboundDestinations: file.outboundDestinations?.length ?? 0, sodRules: file.sodRules?.length ?? 0, notificationPrefs: file.notificationPrefs?.length ?? 0, notificationMutes: file.notificationMutes?.length ?? 0 };
    const transferId = await withTransaction(this.pool, async (tx) => {
      const id = await this.transfers.record(tx, { kind: 'export', formatVersion: file.version, actorId: p.id, status: ConfigTransferStatus.Applied, checksum, summary: counts });
      await this.audit.append(tx, { actorId: p.id, entity: 'configuration', entityId: id, action: 'export', before: null, after: { checksum, counts } });
      return id;
    });
    return { file, json, checksum, transferId };
  }
  private async build(): Promise<ConfigurationFile> {
    const [sites, departments, types, steps, accounts, capabilities, budgets, archivePolicy] = await Promise.all([
      this.pool.query('SELECT code, name_en, name_ar, address, active FROM sites WHERE NOT is_demo ORDER BY code'),
      this.pool.query('SELECT s.code AS site_code, d.name_en, d.name_ar, lower(m.email) AS manager_email FROM departments d JOIN sites s ON s.id = d.site_id LEFT JOIN users m ON m.id = d.manager_user_id AND m.status <> \'deleted\' WHERE NOT s.is_demo ORDER BY s.code, d.name_en'),
      this.pool.query(
        `SELECT t.id, t.code, t.name_en, t.name_ar, t.numbering_prefix, t.enabled, t.creator_roles, t.min_attachments,
                t.requires_signature, t.allow_self_payment, t.form_schema, t.approval_fields, t.attachment_slots, t.signature_placements,
                w.id AS workflow_id, w.code AS cycle_code, w.name AS cycle_name, w.terminal_state
         FROM document_types t JOIN workflows w ON w.id = t.workflow_id ORDER BY t.code`,
      ),
      this.pool.query(`SELECT ws.workflow_id, ws.step_no, ws.role_code, u.email AS assignee_email, ws.resolver, ws.action_kind, ws.return_to, ws.requires_signature, ws.approval_quorum,
        ws.view_role_codes, ws.edit_role_codes, COALESCE((SELECT array_agg(u2.email ORDER BY u2.email) FROM users u2 WHERE u2.id = ANY(ws.view_user_ids)), '{}') AS view_emails,
        COALESCE((SELECT array_agg(u3.email ORDER BY u3.email) FROM users u3 WHERE u3.id = ANY(ws.edit_user_ids)), '{}') AS edit_emails FROM workflow_steps ws LEFT JOIN users u ON u.id = ws.assignee_user_id ORDER BY ws.workflow_id, ws.step_no`),
      this.pool.query(
        `SELECT u.email, u.full_name, u.locale, CASE WHEN ds.is_demo THEN NULL ELSE dep.name_en END AS department_name_en, CASE WHEN ds.is_demo THEN NULL ELSE ds.code END AS department_site_code,
                COALESCE((SELECT array_agg(s2.code ORDER BY s2.code) FROM user_sites us JOIN sites s2 ON s2.id = us.site_id WHERE us.user_id = u.id AND NOT s2.is_demo), '{}') AS site_codes,
                COALESCE((SELECT array_agg(r.code ORDER BY r.code) FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id), '{}') AS role_codes,
                COALESCE((SELECT array_agg(t.code ORDER BY t.code) FROM user_type_grants g JOIN document_types t ON t.id = g.doc_type_id WHERE g.user_id = u.id), '{}') AS type_codes
         FROM users u
         LEFT JOIN departments dep ON dep.id = u.department_id
         LEFT JOIN sites ds ON ds.id = dep.site_id
         WHERE u.status = 'active'
         ORDER BY u.full_name`,
      ),
      this.pool.query(
        `SELECT u.email, c.capability, c.effect, c.site_id, c.expires_at,
                s.code AS site_code, dep.name_en AS department_name_en, ds.code AS department_site_code
         FROM user_capabilities c
         JOIN users u ON u.id = c.user_id
         LEFT JOIN sites s ON s.id = c.site_id
         LEFT JOIN departments dep ON dep.id = c.department_id
         LEFT JOIN sites ds ON ds.id = dep.site_id
         WHERE u.status = 'active' AND NOT COALESCE(s.is_demo, false) AND NOT COALESCE(ds.is_demo, false)
         ORDER BY u.email, c.capability`,
      ),
      this.pool.query(
        `SELECT s.code AS site_code, dep.name_en AS department_name_en, t.code AS type_code, b.fiscal_year, b.allocated, b.currency
         FROM department_budgets b
         JOIN departments dep ON dep.id = b.department_id
         JOIN sites s ON s.id = dep.site_id
         JOIN document_types t ON t.id = b.doc_type_id
         WHERE NOT s.is_demo
         ORDER BY s.code, dep.name_en, t.code, b.fiscal_year`,
      ),
      this.pool.query('SELECT auto_archive_days FROM archive_policy WHERE id = 1'),
    ]);
    const stepsByWorkflow = new Map<string, ConfigCycle['steps']>();
    for (const x of steps.rows) {
      const list = stepsByWorkflow.get(x.workflow_id as string) ?? [];
      list.push({
        stepNo: x.step_no as number,
        roleCode: (x.role_code as string | null) ?? null,
        assigneeEmail: (x.assignee_email as string | null) ?? null,
        resolver: x.resolver as ConfigCycle['steps'][number]['resolver'],
        actionKind: x.action_kind as ConfigCycle['steps'][number]['actionKind'],
        returnTo: x.return_to as ConfigCycle['steps'][number]['returnTo'],
        requiresSignature: x.requires_signature as boolean, approvalQuorum: (x.approval_quorum as number | null) ?? 1,
        stagePermissions: { viewRoleCodes: x.view_role_codes ?? [], editRoleCodes: x.edit_role_codes ?? [], viewEmails: x.view_emails ?? [], editEmails: x.edit_emails ?? [] },
      });
      stepsByWorkflow.set(x.workflow_id as string, list);
    }
    const statusesByType = await this.statuses.all(this.pool);
    const emailByUserId = new Map<string, string>(
      (await this.pool.query('SELECT id, email FROM users')).rows.map((r) => [r.id as string, r.email as string]),
    );
    const cycles = new Map<string, ConfigCycle>();
    const documentTypes: ConfigDocumentType[] = types.rows.map((x) => {
      const cycleCode = x.cycle_code as string;
      if (!cycles.has(cycleCode)) {
        cycles.set(cycleCode, {
          code: cycleCode,
          name: x.cycle_name as string,
          terminalState: x.terminal_state as ConfigCycle['terminalState'],
          steps: stepsByWorkflow.get(x.workflow_id as string) ?? [],
        });
      }
      return {
        code: x.code as string,
        nameEn: x.name_en as string,
        nameAr: x.name_ar as string,
        numberingPrefix: x.numbering_prefix as string,
        cycleCode,
        enabled: x.enabled as boolean,
        creatorRoles: (x.creator_roles as string[]) ?? [],
        minAttachments: x.min_attachments as number,
        requiresSignature: x.requires_signature as boolean,
        allowSelfPayment: x.allow_self_payment as boolean,
        approvalFields: x.approval_fields as string[],
        attachmentSlots: (x.attachment_slots as ConfigDocumentType['attachmentSlots']) ?? [],
        signaturePlacements: ((x.signature_placements as { subjectKind: 'role' | 'person'; roleCode: string | null; userId: string | null; anchor: string }[]) ?? []).map((pl) => ({
          subjectKind: pl.subjectKind,
          roleCode: pl.roleCode,
          userEmail: pl.userId ? (emailByUserId.get(pl.userId) ?? null) : null,
          anchor: pl.anchor,
        })),
        // Normalised on the way out, so every field carries its canonical label key and the file
        // imports back into the same installation or a fresh one unchanged.
        formSchema: formSchemaDef.parse(x.form_schema),
        statuses: (statusesByType.get(x.id as string) ?? []).map(
          (s: StatusEntry): ConfigStatus => ({ code: s.code, kind: s.kind, stepNo: s.stepNo, nameEn: s.nameEn, nameAr: s.nameAr, seq: s.seq }),
        ),
      };
    });
    const capabilitiesByEmail = new Map<string, ConfigCapability[]>();
    for (const x of capabilities.rows) {
      const list = capabilitiesByEmail.get(x.email as string) ?? [];
      list.push({
        capability: x.capability as string,
        effect: x.effect as ConfigCapability['effect'],
        siteCode: x.site_id === GLOBAL_SITE ? null : ((x.site_code as string | null) ?? null),
        department: x.department_name_en ? { siteCode: x.department_site_code as string, nameEn: x.department_name_en as string } : null,
        expiresAt: x.expires_at ? (x.expires_at as Date).toISOString() : null,
      });
      capabilitiesByEmail.set(x.email as string, list);
    }
    const accountList: ConfigAccount[] = accounts.rows.map((x) => ({
      email: x.email as string,
      fullName: x.full_name as string,
      locale: x.locale as ConfigAccount['locale'],
      department: x.department_name_en ? { siteCode: x.department_site_code as string, nameEn: x.department_name_en as string } : null,
      siteCodes: (x.site_codes as string[]) ?? [],
      roleCodes: (x.role_codes as string[]) ?? [],
      typeCodes: (x.type_codes as string[]) ?? [],
      capabilities: capabilitiesByEmail.get(x.email as string) ?? [],
    }));

    const budgetList: ConfigBudget[] = budgets.rows.map((x) => ({
      siteCode: x.site_code as string,
      departmentNameEn: x.department_name_en as string,
      typeCode: x.type_code as string,
      fiscalYear: x.fiscal_year as number,
      allocated: Math.round(Number(x.allocated) * 100) / 100,
      currency: x.currency as string,
    }));

    return {
      format: CONFIG_FORMAT,
      version: CONFIG_VERSION,
      exportedAt: new Date().toISOString(),
      factories: sites.rows.map((x) => ({ code: x.code, nameEn: x.name_en, nameAr: x.name_ar, address: (x.address as string | null) ?? null, active: x.active })),
      departments: departments.rows.map((x) => ({ siteCode: x.site_code, nameEn: x.name_en, nameAr: x.name_ar, managerEmail: (x.manager_email as string | null) ?? null })),
      cycles: [...cycles.values()].sort((a, b) => a.code.localeCompare(b.code)),
      documentTypes,
      accounts: accountList,
      budgets: budgetList, archivePolicy: { autoArchiveDays: (archivePolicy.rows[0]?.auto_archive_days as number | undefined) ?? 30 },
      automations: await exportAutomations(this.pool), etaTaxCodes: await exportEtaTaxCodes(this.pool), roles: await exportRoles(this.pool), paperPermissions: await exportPaperPermissions(this.pool), delegations: await exportDelegations(this.pool), accessRules: await exportAccessRules(this.pool), recurringPapers: await exportRecurringPapers(this.pool), savedFilters: await exportSavedFilters(this.pool),
      outboundDestinations: await exportOutboundDestinations(this.pool), sodRules: await exportSodRules(this.pool), notificationPrefs: await exportNotificationPrefs(this.pool), notificationMutes: await exportNotificationMutes(this.pool),
    };
  }
}
