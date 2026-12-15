import { DEFAULT_APPROVAL_FIELDS, invalidApprovalField } from '../domain/approval-fields.js';
import { createHash, randomBytes } from 'node:crypto';
import type pg from 'pg';
import { z } from 'zod';
import { forbidden, invalid } from '../shared/errors.js';
import { can, capabilityMap } from '../domain/capabilities.js';
import { ROLE } from '../domain/roles.js';
import { claimScopeFor, isClaimedScope } from '../domain/role-claims.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import type { Principal } from '../domain/authorization.js';
import { defaultStatuses, labelStatuses, statusesForCycle, type StatusEntry } from '../domain/document-statuses.js';
import {
  configurationFile,
  cycleVersionCode,
  departmentKey,
  type ConfigAccount,
  type ConfigCycle,
  type ConfigDocumentType,
  type ConfigurationFile,
} from '../domain/configuration-file.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DocumentStatusRepository } from '../infrastructure/repositories/document-status-repository.js';
import type { RoleClaimRepository } from '../infrastructure/repositories/role-claim-repository.js';
import type { ConfigTransferRepository, EntityCounts, TransferChange, TransferEntity } from '../infrastructure/repositories/config-transfer-repository.js';
import { emptyEntityCounts } from '../infrastructure/repositories/config-transfer-repository.js';
import type { PasswordHasher } from './ports.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { CONFIG_TRANSFER_REPORT_LIMIT, GLOBAL_SITE } from '../shared/constants.js';
import { checksumOf } from './configuration-export-service.js';

export interface ImportReport {
  /** The history row for this transfer; null for a dry run that would change nothing. */
  transferId: string | null;
  dryRun: boolean;
  checksum: string;
  counts: Record<TransferEntity, EntityCounts>;
  /** The changes themselves, newest file first, capped for the response; the database keeps them all. */
  changes: TransferChange[];
  warnings: string[];
  /** Accounts this import created. They have no password, so they stay disabled until an administrator resets one. */
  accountsNeedingPassword: string[];
}

export const importRequest = z.object({ file: z.unknown(), dryRun: z.boolean().default(false) }).strict();

const ENTITIES: readonly TransferEntity[] = ['factory', 'department', 'cycle', 'document_type', 'account', 'access', 'budget'];

/** Thrown inside the transaction of a dry run so everything it wrote is rolled back. */
class PreviewFinished extends Error {}

interface WorkflowRow {
  id: string;
  name: string;
  terminalState: string;
  steps: ConfigCycle['steps'];
}

const sameSteps = (a: readonly ConfigCycle['steps'][number][], b: readonly ConfigCycle['steps'][number][]): boolean =>
  a.length === b.length &&
  a.every(
    (s, i) =>
      s.stepNo === b[i]!.stepNo &&
      s.roleCode === b[i]!.roleCode &&
      (s.assigneeEmail ?? null) === (b[i]!.assigneeEmail ?? null) &&
      s.resolver === b[i]!.resolver &&
      s.actionKind === b[i]!.actionKind &&
      s.returnTo === b[i]!.returnTo &&
      s.requiresSignature === b[i]!.requiresSignature,
  );

/** JSON with its keys in a fixed order, so a stored jsonb column and the same value from a file compare equal. */
const canonicalJson = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)));
    }
    return v;
  });

const sameStatuses = (a: readonly StatusEntry[], b: readonly { code: string; nameEn: string | null; nameAr: string | null; seq: number }[]): boolean =>
  a.length === b.length && a.every((s, i) => s.code === b[i]!.code && s.nameEn === b[i]!.nameEn && s.nameAr === b[i]!.nameAr && s.seq === b[i]!.seq);

/**
 * Reads a configuration file back into this installation. Everything is matched on natural keys
 * (factory code, department name inside its factory, cycle code, document type code, email), so
 * importing the same file twice changes nothing the second time and importing it into a second
 * installation builds the same settings there. Nothing is ever deleted: an import adds what is
 * missing, corrects what differs, and leaves everything the file does not mention alone.
 *
 * A dry run does the whole thing and then rolls it back, so the preview the administrator sees is
 * the change set that would actually be written, not an estimate of it.
 */
export class ConfigurationImportService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly statuses: DocumentStatusRepository,
    private readonly claims: RoleClaimRepository,
    private readonly hasher: PasswordHasher,
    private readonly transfers: ConfigTransferRepository,
  ) {}

  async preview(p: Principal, body: unknown): Promise<ImportReport> {
    return this.run(p, body, true);
  }

  async apply(p: Principal, body: unknown): Promise<ImportReport> {
    return this.run(p, body, false);
  }

  private async run(p: Principal, body: unknown, dryRun: boolean): Promise<ImportReport> {
    if (!can(p, 'admin.configTransfer')) throw forbidden('Only a top approver can import a configuration');
    const file = this.parse(body);
    const checksum = checksumOf(JSON.stringify(file));
    if (dryRun) {
      let report: Omit<ImportReport, 'transferId' | 'dryRun' | 'checksum'> | null = null;
      try {
        await withTransaction(this.pool, async (tx) => {
          report = await this.write(tx, p, file);
          throw new PreviewFinished();
        });
      } catch (err) {
        if (!(err instanceof PreviewFinished)) throw err;
      }
      // A dry run that would change nothing is not worth a row in the history: the administrator looked
      // and walked away, and a list of those would bury the transfers that did something.
      const wouldChange = Object.values(report!.counts).some((c) => c.created > 0 || c.updated > 0);
      const transferId = wouldChange
        ? await this.transfers.record(this.pool, { kind: 'import', formatVersion: file.version, actorId: p.id, status: 'preview', checksum, summary: report!.counts })
        : null;
      return { ...report!, transferId, dryRun: true, checksum };
    }
    const result = await withTransaction(this.pool, async (tx) => {
      const written = await this.write(tx, p, file);
      const transferId = await this.transfers.record(tx, {
        kind: 'import',
        formatVersion: file.version,
        actorId: p.id,
        status: 'applied',
        checksum,
        summary: written.counts,
      });
      await this.transfers.recordChanges(tx, transferId, written.changes);
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'configuration',
        entityId: transferId,
        action: 'import',
        before: null,
        after: { checksum, counts: written.counts, warnings: written.warnings.length },
      });
      return { ...written, transferId };
    });
    return { ...result, dryRun: false, checksum };
  }

  private parse(body: unknown): ConfigurationFile {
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
    check('factories', file.factories.map((f) => f.code));
    check('departments', file.departments.map((d) => departmentKey(d.siteCode, d.nameEn)));
    check('cycles', file.cycles.map((c) => c.code));
    check('document types', file.documentTypes.map((t) => t.code));
    check('accounts', file.accounts.map((a) => a.email));
    if (duplicates.length > 0) throw invalid('The file lists the same setting twice', { file: duplicates.join('; ') });
    return file;
  }

  private async write(tx: pg.PoolClient, p: Principal, file: ConfigurationFile): Promise<Omit<ImportReport, 'transferId' | 'dryRun' | 'checksum'>> {
    const counts = Object.fromEntries(ENTITIES.map((e) => [e, emptyEntityCounts()])) as Record<TransferEntity, EntityCounts>;
    const changes: TransferChange[] = [];
    const warnings: string[] = [];
    const accountsNeedingPassword: string[] = [];
    const record = (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>): void => {
      counts[entity][action] += 1;
      if (changes.length < CONFIG_TRANSFER_REPORT_LIMIT) changes.push({ entity, key, action, ...(detail ? { detail } : {}) });
    };

    const factories = await this.applyFactories(tx, file, record);
    const departments = await this.applyDepartments(tx, file, factories, record, warnings);
    const cycles = await this.applyCycles(tx, file, record);
    const types = await this.applyDocumentTypes(tx, file, cycles, record, warnings);
    await this.applyAccounts(tx, p, file, { factories, departments, types }, record, warnings, accountsNeedingPassword);
    await this.applyBudgets(tx, p, file, { departments, types }, record, warnings);

    return { counts, changes, warnings, accountsNeedingPassword };
  }

  private async applyFactories(
    tx: pg.PoolClient,
    file: ConfigurationFile,
    record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void,
  ): Promise<Map<string, { id: string; nameEn: string; nameAr: string; address: string | null; active: boolean }>> {
    const existing = new Map(
      (await tx.query('SELECT id, code, name_en, name_ar, address, active FROM sites')).rows.map((x) => [
        x.code as string,
        { id: x.id as string, nameEn: x.name_en as string, nameAr: x.name_ar as string, address: (x.address as string | null) ?? null, active: x.active as boolean },
      ]),
    );
    for (const factory of file.factories) {
      const current = existing.get(factory.code);
      if (!current) {
        const r = await tx.query('INSERT INTO sites (code, name_en, name_ar, address, active) VALUES ($1, $2, $3, $4, $5) RETURNING id', [
          factory.code,
          factory.nameEn,
          factory.nameAr,
          factory.address,
          factory.active,
        ]);
        existing.set(factory.code, { id: r.rows[0].id as string, ...factory });
        record('factory', factory.code, 'created');
        continue;
      }
      if (current.nameEn !== factory.nameEn || current.nameAr !== factory.nameAr || current.address !== factory.address || current.active !== factory.active) {
        await tx.query('UPDATE sites SET name_en = $2, name_ar = $3, address = $4, active = $5, updated_at = now() WHERE id = $1', [
          current.id,
          factory.nameEn,
          factory.nameAr,
          factory.address,
          factory.active,
        ]);
        existing.set(factory.code, { ...current, ...factory });
        record('factory', factory.code, 'updated');
        continue;
      }
      record('factory', factory.code, 'unchanged');
    }
    return existing;
  }

  private async applyDepartments(
    tx: pg.PoolClient,
    file: ConfigurationFile,
    factories: Map<string, { id: string }>,
    record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void,
    warnings: string[],
  ): Promise<Map<string, string>> {
    const existing = new Map<string, { id: string; nameAr: string }>();
    for (const x of (await tx.query('SELECT d.id, s.code AS site_code, d.name_en, d.name_ar FROM departments d JOIN sites s ON s.id = d.site_id')).rows) {
      existing.set(departmentKey(x.site_code as string, x.name_en as string), { id: x.id as string, nameAr: x.name_ar as string });
    }
    const byKey = new Map<string, string>();
    for (const [key, value] of existing) byKey.set(key, value.id);
    for (const department of file.departments) {
      const key = departmentKey(department.siteCode, department.nameEn);
      const factory = factories.get(department.siteCode);
      if (!factory) {
        warnings.push(`Department ${key} skipped: the file has no factory ${department.siteCode}`);
        record('department', key, 'skipped', { reason: 'unknown factory' });
        continue;
      }
      const current = existing.get(key);
      if (!current) {
        const r = await tx.query('INSERT INTO departments (site_id, name_en, name_ar) VALUES ($1, $2, $3) RETURNING id', [factory.id, department.nameEn, department.nameAr]);
        byKey.set(key, r.rows[0].id as string);
        existing.set(key, { id: r.rows[0].id as string, nameAr: department.nameAr });
        record('department', key, 'created');
        continue;
      }
      if (current.nameAr !== department.nameAr) {
        await tx.query('UPDATE departments SET name_ar = $2, updated_at = now() WHERE id = $1', [current.id, department.nameAr]);
        record('department', key, 'updated');
        continue;
      }
      record('department', key, 'unchanged');
    }
    return byKey;
  }

  private async applyCycles(
    tx: pg.PoolClient,
    file: ConfigurationFile,
    record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void,
  ): Promise<Map<string, { id: string; steps: ConfigCycle['steps'] }>> {
    const workflows = new Map<string, WorkflowRow>();
    const steps = new Map<string, ConfigCycle['steps']>();
    for (const x of (await tx.query('SELECT id, code, name, terminal_state FROM workflows')).rows) {
      workflows.set(x.code as string, { id: x.id as string, name: x.name as string, terminalState: x.terminal_state as string, steps: [] });
      steps.set(x.id as string, []);
    }
    for (const x of (await tx.query('SELECT ws.workflow_id, ws.step_no, ws.role_code, u.email AS assignee_email, ws.resolver, ws.action_kind, ws.return_to, ws.requires_signature FROM workflow_steps ws LEFT JOIN users u ON u.id = ws.assignee_user_id ORDER BY ws.workflow_id, ws.step_no')).rows) {
      steps.get(x.workflow_id as string)?.push({
        stepNo: x.step_no as number,
        roleCode: (x.role_code as string | null) ?? null,
        assigneeEmail: (x.assignee_email as string | null) ?? null,
        resolver: x.resolver as ConfigCycle['steps'][number]['resolver'],
        actionKind: x.action_kind as ConfigCycle['steps'][number]['actionKind'],
        returnTo: x.return_to as ConfigCycle['steps'][number]['returnTo'],
        requiresSignature: x.requires_signature as boolean,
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
  }

  /** The account an email names, created disabled when the file's accounts have not been read yet. */
  private async userIdForEmail(tx: pg.PoolClient, email: string): Promise<string> {
    const found = await tx.query('SELECT id FROM users WHERE lower(email) = $1', [email]);
    if (found.rows.length) return found.rows[0].id as string;
    const passwordHash = await this.hasher.hash(randomBytes(32).toString('base64url'));
    const made = await tx.query(
      `INSERT INTO users (email, full_name, password_hash, locale, status) VALUES ($1, $1, $2, 'en', 'disabled') RETURNING id`,
      [email, passwordHash],
    );
    return made.rows[0].id as string;
  }

  private async insertCycle(tx: pg.PoolClient, code: string, name: string, cycle: ConfigCycle): Promise<string> {
    const w = await tx.query('INSERT INTO workflows (code, name, terminal_state) VALUES ($1, $2, $3) RETURNING id', [code, name, cycle.terminalState]);
    const id = w.rows[0].id as string;
    for (const step of cycle.steps) {
      const assigneeUserId = step.assigneeEmail ? await this.userIdForEmail(tx, step.assigneeEmail) : null;
      await tx.query(
        'INSERT INTO workflow_steps (workflow_id, step_no, role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
        [id, step.stepNo, assigneeUserId ? null : step.roleCode, assigneeUserId, step.resolver, step.actionKind, step.returnTo, step.requiresSignature],
      );
    }
    return id;
  }

  private async applyDocumentTypes(
    tx: pg.PoolClient,
    file: ConfigurationFile,
    cycles: Map<string, { id: string; steps: ConfigCycle['steps'] }>,
    record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void,
    warnings: string[],
  ): Promise<Map<string, string>> {
    const existing = new Map<string, { id: string; workflowId: string; nameEn: string; nameAr: string; prefix: string; enabled: boolean; creatorRoles: string[]; minAttachments: number; requiresSignature: boolean; allowSelfPayment: boolean; approvalFields: string[]; attachmentSlots: unknown; signaturePlacements: unknown; formSchema: unknown }>();
    for (const x of (await tx.query('SELECT id, code, workflow_id, name_en, name_ar, numbering_prefix, enabled, creator_roles, min_attachments, requires_signature, allow_self_payment, approval_fields, attachment_slots, signature_placements, form_schema FROM document_types')).rows) {
      existing.set(x.code as string, {
        id: x.id as string,
        workflowId: x.workflow_id as string,
        nameEn: x.name_en as string,
        nameAr: x.name_ar as string,
        prefix: x.numbering_prefix as string,
        enabled: x.enabled as boolean,
        creatorRoles: (x.creator_roles as string[]) ?? [],
        minAttachments: x.min_attachments as number,
        requiresSignature: x.requires_signature as boolean,
        allowSelfPayment: x.allow_self_payment as boolean,
        approvalFields: x.approval_fields as string[],
        attachmentSlots: x.attachment_slots ?? [],
        signaturePlacements: x.signature_placements ?? [],
        formSchema: x.form_schema,
      });
    }
    const byCode = new Map<string, string>();
    for (const [code, value] of existing) byCode.set(code, value.id);

    for (const type of file.documentTypes) {
      const cycle = cycles.get(type.cycleCode);
      if (!cycle) {
        warnings.push(`Document type ${type.code} skipped: the file has no cycle ${type.cycleCode}`);
        record('document_type', type.code, 'skipped', { reason: 'unknown cycle' });
        continue;
      }
      const workflowId = cycle.id;
      const statusList = this.statusListFor(type, cycle.steps, warnings);
      const formSchema = JSON.stringify(type.formSchema);
      const current = existing.get(type.code);
      const approvalFields = type.approvalFields ?? current?.approvalFields ?? DEFAULT_APPROVAL_FIELDS;
      const attachmentSlots = type.attachmentSlots ?? current?.attachmentSlots ?? [];
      const signaturePlacements = type.signaturePlacements
        ? await Promise.all(type.signaturePlacements.map(async (pl) => ({
            subjectKind: pl.subjectKind,
            roleCode: pl.roleCode,
            userId: pl.userEmail ? await this.userIdForEmail(tx, pl.userEmail) : null,
            anchor: pl.anchor,
          })))
        : (current?.signaturePlacements ?? []);
      if (invalidApprovalField(approvalFields, type.formSchema.fields)) {
        throw invalid('Approval fields must name fields on this type', { approvalFields: 'unknown_field' });
      }
      if (!current) {
        const r = await tx.query(
          `INSERT INTO document_types (code, name_en, name_ar, numbering_prefix, workflow_id, creator_roles, form_schema, enabled, min_attachments, requires_signature, allow_self_payment, approval_fields, attachment_slots, signature_placements)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING id`,
          [type.code, type.nameEn, type.nameAr, type.numberingPrefix, workflowId, type.creatorRoles, formSchema, type.enabled, type.minAttachments, type.requiresSignature, type.allowSelfPayment, approvalFields, JSON.stringify(attachmentSlots), JSON.stringify(signaturePlacements)],
        );
        const id = r.rows[0].id as string;
        await this.statuses.replace(tx, id, statusList);
        byCode.set(type.code, id);
        record('document_type', type.code, 'created');
        continue;
      }
      const storedStatuses = await this.statuses.forType(tx, current.id);
      const statusesChanged = !sameStatuses(storedStatuses, statusList);
      const fields: string[] = [];
      if (current.nameEn !== type.nameEn) fields.push('nameEn');
      if (current.nameAr !== type.nameAr) fields.push('nameAr');
      if (current.prefix !== type.numberingPrefix) fields.push('numberingPrefix');
      if (current.workflowId !== workflowId) fields.push('cycle');
      if (current.enabled !== type.enabled) fields.push('enabled');
      if (current.creatorRoles.join(',') !== [...type.creatorRoles].join(',')) fields.push('creatorRoles');
      if (current.minAttachments !== type.minAttachments) fields.push('minAttachments');
      if (current.requiresSignature !== type.requiresSignature) fields.push('requiresSignature');
      if (current.allowSelfPayment !== type.allowSelfPayment) fields.push('allowSelfPayment');
      if (current.approvalFields.join(',') !== [...approvalFields].join(',')) fields.push('approvalFields');
      if (canonicalJson(current.attachmentSlots) !== canonicalJson(attachmentSlots)) fields.push('attachmentSlots');
      if (canonicalJson(current.signaturePlacements) !== canonicalJson(signaturePlacements)) fields.push('signaturePlacements');
      if (canonicalJson(current.formSchema) !== canonicalJson(type.formSchema)) fields.push('fields');
      if (statusesChanged) fields.push('statuses');
      if (fields.length === 0) {
        record('document_type', type.code, 'unchanged');
        continue;
      }
      await tx.query(
        `UPDATE document_types SET name_en = $2, name_ar = $3, numbering_prefix = $4, workflow_id = $5, creator_roles = $6, form_schema = $7,
           enabled = $8, min_attachments = $9, requires_signature = $10, allow_self_payment = $11, approval_fields = $12,
           attachment_slots = $13, signature_placements = $14 WHERE id = $1`,
        [current.id, type.nameEn, type.nameAr, type.numberingPrefix, workflowId, type.creatorRoles, formSchema, type.enabled, type.minAttachments, type.requiresSignature, type.allowSelfPayment, approvalFields, JSON.stringify(attachmentSlots), JSON.stringify(signaturePlacements)],
      );
      if (statusesChanged) await this.statuses.replace(tx, current.id, statusList);
      record('document_type', type.code, 'updated', { fields });
    }
    return byCode;
  }

  /**
   * The status list for a type: the file's labels and order when they cover exactly the statuses the
   * cycle produces. A list that does not match is reported and rebuilt from the cycle, keeping the names
   * the file gave the statuses that survive, so a type never ends up showing a status its documents
   * cannot reach and never loses one they can.
   */
  private statusListFor(type: ConfigDocumentType, steps: ConfigCycle['steps'], warnings: string[]): StatusEntry[] {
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

  private async applyAccounts(
    tx: pg.PoolClient,
    p: Principal,
    file: ConfigurationFile,
    refs: { factories: Map<string, { id: string }>; departments: Map<string, string>; types: Map<string, string> },
    record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void,
    warnings: string[],
    accountsNeedingPassword: string[],
  ): Promise<void> {
    const users = new Map<string, { id: string; fullName: string; locale: string; departmentId: string | null }>();
    for (const x of (await tx.query(`SELECT id, lower(email) AS email, full_name, locale, department_id FROM users WHERE status <> 'deleted'`)).rows) {
      users.set(x.email as string, { id: x.id as string, fullName: x.full_name as string, locale: x.locale as string, departmentId: (x.department_id as string | null) ?? null });
    }
    const canTopRoles = can(p, 'users.delete');
    for (const account of file.accounts) {
      const departmentId = account.department ? (refs.departments.get(departmentKey(account.department.siteCode, account.department.nameEn)) ?? null) : null;
      if (account.department && !departmentId) {
        warnings.push(`${account.email}: the department ${departmentKey(account.department.siteCode, account.department.nameEn)} is not in this installation, so it was left unset`);
      }
      const siteIds = account.siteCodes.map((code) => refs.factories.get(code)?.id).filter((id): id is string => id !== undefined);
      const current = users.get(account.email);
      let userId: string;
      if (!current) {
        // No password travels in a configuration file, so a new account is created disabled and the
        // administrator sets a password before the person can sign in.
        const passwordHash = await this.hasher.hash(randomBytes(32).toString('base64url'));
        const r = await tx.query(`INSERT INTO users (email, full_name, password_hash, department_id, locale, status) VALUES ($1, $2, $3, $4, $5, 'disabled') RETURNING id`, [
          account.email,
          account.fullName,
          passwordHash,
          departmentId,
          account.locale,
        ]);
        userId = r.rows[0].id as string;
        users.set(account.email, { id: userId, fullName: account.fullName, locale: account.locale, departmentId });
        accountsNeedingPassword.push(account.email);
        record('account', account.email, 'created', { status: 'disabled' });
      } else {
        userId = current.id;
        const fields: string[] = [];
        if (current.fullName !== account.fullName) fields.push('fullName');
        if (current.locale !== account.locale) fields.push('locale');
        if (departmentId !== null && current.departmentId !== departmentId) fields.push('department');
        if (fields.length === 0) {
          record('account', account.email, 'unchanged');
        } else {
          await tx.query('UPDATE users SET full_name = $2, locale = $3, department_id = $4, updated_at = now() WHERE id = $1', [userId, account.fullName, account.locale, departmentId ?? current.departmentId]);
          record('account', account.email, 'updated', { fields });
        }
      }
      await this.applyAccess(tx, p, account, userId, { siteIds, departmentId, canTopRoles, types: refs.types }, record, warnings);
      await this.applyCapabilities(tx, p, account, userId, refs, record, warnings);
    }
  }

  /** Roles, factories and document types: added when missing, never removed. */
  private async applyAccess(
    tx: pg.PoolClient,
    p: Principal,
    account: ConfigAccount,
    userId: string,
    ctx: { siteIds: string[]; departmentId: string | null; canTopRoles: boolean; types: Map<string, string> },
    record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void,
    warnings: string[],
  ): Promise<void> {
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
  }

  private async applyCapabilities(
    tx: pg.PoolClient,
    p: Principal,
    account: ConfigAccount,
    userId: string,
    refs: { factories: Map<string, { id: string }>; departments: Map<string, string> },
    record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void,
    warnings: string[],
  ): Promise<void> {
    for (const override of account.capabilities) {
      if (!capabilityMap.has(override.capability)) {
        warnings.push(`${account.email}: the permission ${override.capability} does not exist in this version and was skipped`);
        record('access', `${account.email} permission ${override.capability}`, 'skipped', { reason: 'unknown permission' });
        continue;
      }
      // Creating a document must name its type: a file that grants create without one is granting a
      // wildcard over the action that carries money, so it is skipped and said out loud.
      if (override.capability === 'documents.create' && override.effect === 'allow') {
        warnings.push(`${account.email}: creating a document must name its type, so the create permission was skipped - grant the types instead`);
        record('access', `${account.email} permission ${override.capability}`, 'skipped', { reason: 'create names no type' });
        continue;
      }
      const siteId = override.siteCode ? (refs.factories.get(override.siteCode)?.id ?? null) : null;
      if (override.siteCode && !siteId) {
        warnings.push(`${account.email}: the factory ${override.siteCode} for the permission ${override.capability} is not here, so it was skipped`);
        record('access', `${account.email} permission ${override.capability}`, 'skipped', { reason: 'unknown factory' });
        continue;
      }
      const departmentId = override.department ? (refs.departments.get(departmentKey(override.department.siteCode, override.department.nameEn)) ?? null) : null;
      if (override.department && !departmentId) {
        warnings.push(`${account.email}: the department for the permission ${override.capability} is not here, so it was skipped`);
        record('access', `${account.email} permission ${override.capability}`, 'skipped', { reason: 'unknown department' });
        continue;
      }
      const r = await tx.query(
        `INSERT INTO user_capabilities (user_id, capability, effect, site_id, department_id, set_by, expires_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, now())
         ON CONFLICT (user_id, capability, site_id, department_id)
         DO UPDATE SET effect = EXCLUDED.effect, set_by = EXCLUDED.set_by, expires_at = EXCLUDED.expires_at, updated_at = now()
         WHERE user_capabilities.effect <> EXCLUDED.effect OR user_capabilities.expires_at IS DISTINCT FROM EXCLUDED.expires_at
         RETURNING user_id`,
        [userId, override.capability, override.effect, siteId ?? GLOBAL_SITE, departmentId ?? GLOBAL_SITE, p.id, override.expiresAt ? new Date(override.expiresAt) : null],
      );
      record('access', `${account.email} permission ${override.capability}`, r.rowCount === 1 ? 'updated' : 'unchanged');
    }
  }

  private async applyBudgets(
    tx: pg.PoolClient,
    p: Principal,
    file: ConfigurationFile,
    refs: { departments: Map<string, string>; types: Map<string, string> },
    record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void,
    warnings: string[],
  ): Promise<void> {
    for (const budget of file.budgets) {
      const key = `${departmentKey(budget.siteCode, budget.departmentNameEn)} ${budget.typeCode} ${budget.fiscalYear}`;
      const departmentId = refs.departments.get(departmentKey(budget.siteCode, budget.departmentNameEn));
      const typeId = refs.types.get(budget.typeCode);
      if (!departmentId || !typeId) {
        warnings.push(`Budget ${key} skipped: ${departmentId ? 'the document type' : 'the department'} is not in this installation`);
        record('budget', key, 'skipped', { reason: departmentId ? 'unknown document type' : 'unknown department' });
        continue;
      }
      const existing = await tx.query('SELECT allocated, currency FROM department_budgets WHERE department_id = $1 AND doc_type_id = $2 AND fiscal_year = $3', [
        departmentId,
        typeId,
        budget.fiscalYear,
      ]);
      if (existing.rowCount === 0) {
        await tx.query(
          `INSERT INTO department_budgets (department_id, doc_type_id, fiscal_year, allocated, currency, updated_by) VALUES ($1, $2, $3, $4, $5, $6)`,
          [departmentId, typeId, budget.fiscalYear, budget.allocated, budget.currency, p.id],
        );
        record('budget', key, 'created');
        continue;
      }
      const current = existing.rows[0];
      if (Math.round(Number(current.allocated) * 100) / 100 !== budget.allocated || current.currency !== budget.currency) {
        await tx.query('UPDATE department_budgets SET allocated = $4, currency = $5, updated_by = $6, updated_at = now() WHERE department_id = $1 AND doc_type_id = $2 AND fiscal_year = $3', [
          departmentId,
          typeId,
          budget.fiscalYear,
          budget.allocated,
          budget.currency,
          p.id,
        ]);
        record('budget', key, 'updated');
        continue;
      }
      record('budget', key, 'unchanged');
    }
  }

  /** Runs one risky write inside a savepoint: a claim somebody else holds skips that one grant, not the whole import. */
  private async inSavepoint(tx: pg.PoolClient, fn: () => Promise<void>): Promise<{ ok: true } | { ok: false }> {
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
}
