import type pg from 'pg';
import { z } from 'zod';
import { forbidden } from '../../shared/errors.js';
import { can } from '../../domain/capabilities.js';
import type { Principal } from '../../domain/authorization.js';
import { type StatusEntry } from '../../domain/document-statuses.js';
import { departmentKey, type ConfigCycle, type ConfigurationFile } from '../../domain/configuration-file.js';
import type { EntityCounts, TransferChange, TransferEntity } from '../../infrastructure/repositories/config-transfer-repository.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { checksumOf } from '../configuration-export-service.js';
import { ConfigurationImportService } from './part_0.js';

const __proto_ConfigurationImportService_run: ConfigurationImportService['run'] = async function(this: ConfigurationImportService, p: Principal, body: unknown, dryRun: boolean) {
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
  };
try { ConfigurationImportService.prototype.run = __proto_ConfigurationImportService_run; } catch { queueMicrotask(() => { ConfigurationImportService.prototype.run = __proto_ConfigurationImportService_run; }); }

const __proto_ConfigurationImportService_applyFactories: ConfigurationImportService['applyFactories'] = async function(this: ConfigurationImportService, tx: pg.PoolClient, file: ConfigurationFile, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void) {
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
  };
try { ConfigurationImportService.prototype.applyFactories = __proto_ConfigurationImportService_applyFactories; } catch { queueMicrotask(() => { ConfigurationImportService.prototype.applyFactories = __proto_ConfigurationImportService_applyFactories; }); }

const __proto_ConfigurationImportService_applyDepartments: ConfigurationImportService['applyDepartments'] = async function(this: ConfigurationImportService, tx: pg.PoolClient, file: ConfigurationFile, factories: Map<string, { id: string }>, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void, warnings: string[]) {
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
  };
try { ConfigurationImportService.prototype.applyDepartments = __proto_ConfigurationImportService_applyDepartments; } catch { queueMicrotask(() => { ConfigurationImportService.prototype.applyDepartments = __proto_ConfigurationImportService_applyDepartments; }); }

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

export const ENTITIES: readonly TransferEntity[] = ['factory', 'department', 'cycle', 'document_type', 'account', 'access', 'budget'];

export class PreviewFinished extends Error {}

export interface WorkflowRow {
  id: string;
  name: string;
  terminalState: string;
  steps: ConfigCycle['steps'];
}

export const sameSteps = (a: readonly ConfigCycle['steps'][number][], b: readonly ConfigCycle['steps'][number][]): boolean =>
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

export const canonicalJson = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)));
    }
    return v;
  });

export const sameStatuses = (a: readonly StatusEntry[], b: readonly { code: string; nameEn: string | null; nameAr: string | null; seq: number }[]): boolean =>
  a.length === b.length && a.every((s, i) => s.code === b[i]!.code && s.nameEn === b[i]!.nameEn && s.nameAr === b[i]!.nameAr && s.seq === b[i]!.seq);
