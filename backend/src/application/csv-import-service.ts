import type pg from 'pg';
import { forbidden, invalid } from '../shared/errors.js';
import { can, canOnDocumentType } from '../domain/capabilities.js';
import { hasSiteAccess, scopeAllowsSite, siteScope, type Principal } from '../domain/authorization.js';
import { holdsPaperRight, PAPER_PERMISSION } from '../domain/paper-permissions.js';
import {
  CSV_IMPORT_MAX_BYTES, CSV_IMPORT_MAX_ROWS, CsvImportRowStatus,
  parseCsvPapers, parseCsvUsers,
  type CsvImportKind, type CsvPaperRow, type CsvRowError,
} from '../domain/csv-import.js';
import type { FormSchema } from '../domain/form-schema.js';
import { parseCsv } from './archive-core.js';
import type { PdfLayoutTextExtractor } from './productivity/pdf-import.js';
import { importFileTable } from './csv-import-file.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { PasswordHasher } from './ports.js';
import type { DocumentLifecycleService } from './document-lifecycle-service.js';

export type { CsvImportReport, CsvImportRowReport } from './csv-import-report.js';
import { csvErrorRows, csvImportReport, type CsvImportReport } from './csv-import-report.js';
import { createImportedUser, type CheckedUser } from './csv-import-user-creation.js';

interface CheckedPaper extends CsvPaperRow { siteId: string; payload: { [key: string]: unknown } }
type ImportFormat = 'csv' | 'xlsx' | 'pdf';

/**
 * CSV/XLSX/PDF import (#60). Preview is the whole validation with nothing written —
 * the same checks commit re-runs before writing, so the preview is never a
 * guess. Commit writes the rows that pass and reports the rest per line;
 * one bad row never blocks its neighbours (the archive-import pattern).
 * Users need `admin.userRoles` and arrive disabled with no grants; papers
 * are the importer's own drafts, so every create grant is re-checked by
 * the ordinary create path. Both commits are audited as one import plus
 * the per-account / per-paper entries those paths already write.
 */
export class CsvImportService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly hasher: PasswordHasher,
    private readonly documents: DocumentLifecycleService,
    private readonly pdfText: PdfLayoutTextExtractor,
  ) {}

  async run(p: Principal, kind: CsvImportKind, csv: string, dryRun: boolean, idempotencyKey?: string): Promise<CsvImportReport> {
    if (Buffer.byteLength(csv, 'utf8') > CSV_IMPORT_MAX_BYTES) throw invalid('The CSV file is too large');
    const table = parseCsv(csv.replace(/^\uFEFF/, ''));
    return this.runTable(p, kind, table, dryRun, idempotencyKey, 'csv');
  }

  /** The same import from an .xlsx file or a text-layer PDF table (old
   * papers/accounts printed to PDF): only the table's source differs.
   * The accounts gate runs before PDF extraction — parsing a PDF is the
   * expensive step, so an account that may not import accounts never
   * starts it. */
  async runXlsx(p: Principal, kind: CsvImportKind, bytes: Buffer, dryRun: boolean, idempotencyKey?: string): Promise<CsvImportReport> {
    return this.runTable(p, kind, await importFileTable('xlsx', bytes, this.pdfText), dryRun, idempotencyKey, 'xlsx');
  }

  async runPdf(p: Principal, kind: CsvImportKind, bytes: Buffer, dryRun: boolean, idempotencyKey?: string): Promise<CsvImportReport> {
    if (kind === 'users' && !can(p, 'admin.userRoles')) throw forbidden('Only a top approver can import accounts');
    return this.runTable(p, kind, await importFileTable('pdf', bytes, this.pdfText), dryRun, idempotencyKey, 'pdf');
  }

  private async runTable(
    p: Principal, kind: CsvImportKind, table: string[][], dryRun: boolean,
    idempotencyKey: string | undefined, format: ImportFormat,
  ): Promise<CsvImportReport> {
    if (table.length < 2) throw invalid('The file needs a header row and at least one data row');
    if (table.length - 1 > CSV_IMPORT_MAX_ROWS) throw invalid(`One import takes at most ${CSV_IMPORT_MAX_ROWS} rows; split the file`);
    return kind === 'users' ? this.users(p, table, dryRun, format) : this.papers(p, table, dryRun, idempotencyKey, format);
  }

  private async users(p: Principal, table: string[][], dryRun: boolean, format: ImportFormat = 'csv'): Promise<CsvImportReport> {
    if (!can(p, 'admin.userRoles')) throw forbidden('Only a top approver can import accounts');
    const parsed = parseCsvUsers(table);
    const errors = [...parsed.errors];
    const checked: CheckedUser[] = [];
    const emails = parsed.rows.map((r) => r.email);
    const existing = emails.length
      ? new Set(((await this.pool.query('SELECT lower(email) AS email FROM users WHERE lower(email) = ANY($1::text[])', [emails])).rows as { email: string }[]).map((r) => r.email))
      : new Set<string>();
    for (const row of parsed.rows) {
      const rowErrors: CsvRowError[] = [];
      if (existing.has(row.email)) rowErrors.push({ line: row.line, field: 'email', message: 'An account with this email already exists; it was left unchanged' });
      let departmentId: string | null = null;
      if (row.siteCode) {
        const site = await this.pool.query('SELECT id FROM sites WHERE code = $1 AND active', [row.siteCode]);
        const siteId = site.rows[0]?.id as string | undefined;
        if (!siteId) rowErrors.push({ line: row.line, field: 'site_code', message: `Unknown or inactive factory ${row.siteCode}` });
        else if (!scopeAllowsSite(siteScope(p), siteId)) rowErrors.push({ line: row.line, field: 'site_code', message: 'That factory is outside your scope' });
        else if (row.departmentName) {
          const dep = await this.pool.query(
            'SELECT id FROM departments WHERE site_id = $1 AND (lower(name_en) = lower($2) OR name_ar = $2)',
            [siteId, row.departmentName],
          );
          if (dep.rows.length !== 1) rowErrors.push({ line: row.line, field: 'department_name', message: `No single department named ${row.departmentName} in ${row.siteCode}` });
          else departmentId = dep.rows[0].id as string;
        }
      }
      errors.push(...rowErrors);
      if (!rowErrors.length) checked.push({ ...row, departmentId });
    }
    const rows = csvErrorRows(errors);
    for (const row of checked) {
      if (dryRun) {
        rows.push({ line: row.line, label: row.email, status: CsvImportRowStatus.Ready, errors: [], warnings: row.warnings });
        continue;
      }
      try {
        const id = await createImportedUser(this.pool, this.audit, this.hasher, p, row);
        rows.push({ line: row.line, label: row.email, status: CsvImportRowStatus.Created, id, errors: [], warnings: row.warnings });
      } catch {
        rows.push({ line: row.line, label: row.email, status: CsvImportRowStatus.Error, errors: [{ field: 'email', message: 'The account could not be created (it may have been created meanwhile)' }], warnings: row.warnings });
      }
    }
    const result = csvImportReport('users', dryRun, table.length - 1, rows);
    if (!dryRun) await this.auditImport(p, result, format);
    return result;
  }

  private async papers(p: Principal, table: string[][], dryRun: boolean, idempotencyKey?: string, format: ImportFormat = 'csv'): Promise<CsvImportReport> {
    const parsed = parseCsvPapers(table);
    const errors = [...parsed.errors];
    const checked: CheckedPaper[] = [];
    for (const row of parsed.rows) {
      const rowErrors: CsvRowError[] = [];
      const type = (await this.pool.query('SELECT id, form_schema FROM document_types WHERE code = $1 AND enabled', [row.typeCode])).rows[0] as
        | { id: string; form_schema: FormSchema } | undefined;
      const site = (await this.pool.query('SELECT id FROM sites WHERE code = $1 AND active', [row.siteCode])).rows[0] as { id: string } | undefined;
      if (!type) rowErrors.push({ line: row.line, field: 'type_code', message: `Unknown or disabled document type ${row.typeCode}` });
      if (!site) rowErrors.push({ line: row.line, field: 'site_code', message: `Unknown or inactive factory ${row.siteCode}` });
      const payload: { [key: string]: unknown } = {};
      if (type && site) {
        if (!canOnDocumentType(p, 'documents.create', type.id)) rowErrors.push({ line: row.line, field: 'type_code', message: 'Your account cannot create this document type' });
        if (!p.siteIds.includes(site.id) || !hasSiteAccess(p, site.id)) rowErrors.push({ line: row.line, field: 'site_code', message: 'No access to this factory' });
        else if (!can(p, 'documents.create', site.id) || !holdsPaperRight(p, PAPER_PERMISSION.create, site.id)) {
          rowErrors.push({ line: row.line, field: 'site_code', message: 'Creating papers in this factory is not allowed for your account' });
        }
        if (type.form_schema.amountRequired && !row.amount) rowErrors.push({ line: row.line, field: 'amount', message: 'This document type requires an amount' });
        const fields = new Map(type.form_schema.fields.map((f) => [f.key, f]));
        for (const [key, value] of Object.entries(row.fields)) {
          const field = fields.get(key);
          if (!field) rowErrors.push({ line: row.line, field: `field_${key}`, message: `${row.typeCode} has no field ${key}` });
          else if (field.reference) rowErrors.push({ line: row.line, field: `field_${key}`, message: 'Reference fields are written by external systems, never imported' });
          else if (field.type === 'number') {
            const num = Number(value);
            if (!Number.isFinite(num)) rowErrors.push({ line: row.line, field: `field_${key}`, message: 'Must be a number' });
            else payload[key] = num;
          } else payload[key] = value;
        }
        for (const field of type.form_schema.fields) {
          if (field.required && !field.reference && payload[field.key] === undefined) {
            rowErrors.push({ line: row.line, field: `field_${field.key}`, message: 'Required by this document type' });
          }
        }
      }
      errors.push(...rowErrors);
      if (!rowErrors.length && site) checked.push({ ...row, siteId: site.id, payload });
    }
    const rows = csvErrorRows(errors);
    for (const row of checked) {
      if (dryRun) {
        rows.push({ line: row.line, label: row.summary, status: CsvImportRowStatus.Ready, errors: [], warnings: row.warnings });
        continue;
      }
      try {
        const input = { typeCode: row.typeCode, siteId: row.siteId, summary: row.summary, amount: row.amount, currency: row.currency, payload: row.payload };
        // A retried commit replays each row under its own derived key instead of drafting twice.
        const doc = idempotencyKey
          ? (await this.documents.createDraftIdempotent(p, input, { key: `${idempotencyKey}:csv:${row.line}`, method: 'POST', path: '/csv-import' })).document
          : await this.documents.createDraft(p, input);
        rows.push({ line: row.line, label: row.summary, status: CsvImportRowStatus.Created, id: doc.id, errors: [], warnings: row.warnings });
      } catch (e) {
        rows.push({ line: row.line, label: row.summary, status: CsvImportRowStatus.Error, errors: [{ field: 'summary', message: e instanceof Error ? e.message : 'The draft could not be created' }], warnings: row.warnings });
      }
    }
    const result = csvImportReport('papers', dryRun, table.length - 1, rows);
    if (!dryRun) await this.auditImport(p, result, format);
    return result;
  }

  private async auditImport(p: Principal, result: CsvImportReport, format: ImportFormat): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      await this.audit.append(tx, {
        actorId: p.id, entity: 'csv_import', entityId: null, action: 'import', before: null,
        after: { kind: result.kind, format, total: result.total, created: result.created, failed: result.failed },
      });
    });
  }
}
