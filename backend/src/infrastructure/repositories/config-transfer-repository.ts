import type { Db } from '../db/pool.js';

/** Where a configuration transfer stands: applied, previewed only, or failed. */
export const ConfigTransferStatus = { Applied: 'applied', Preview: 'preview', Failed: 'failed' } as const;
export type ConfigTransferStatus = (typeof ConfigTransferStatus)[keyof typeof ConfigTransferStatus];

/** What a configuration file can touch, one name per kind of setting. */
export type TransferEntity = 'factory' | 'department' | 'cycle' | 'document_type' | 'account' | 'access' | 'budget' | 'archive_policy' | 'automation' | 'eta_tax_code' | 'role' | 'paper_permission' | 'delegation' | 'access_rule' | 'recurring_paper' | 'saved_filter' | 'outbound_destination' | 'sod_rule' | 'notification_prefs' | 'department_manager';

export interface EntityCounts {
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
}

export interface TransferChange {
  entity: TransferEntity;
  key: string;
  action: 'created' | 'updated' | 'unchanged' | 'skipped';
  detail?: {[key: string]: unknown};
}

export interface TransferRow {
  id: string;
  kind: 'export' | 'import';
  formatVersion: number;
  status: ConfigTransferStatus;
  checksum: string;
  summary: unknown;
  error: string | null;
  actorName: string | null;
  at: string;
}

export const emptyEntityCounts = (): EntityCounts => ({ created: 0, updated: 0, unchanged: 0, skipped: 0 });

/** The record of configuration files moving in and out, and of what each import changed. */
export class ConfigTransferRepository {
  async record(
    db: Db,
    input: { kind: 'export' | 'import'; formatVersion: number; actorId: string; status: ConfigTransferStatus; checksum: string; summary: unknown; error?: string | null },
  ): Promise<string> {
    const r = await db.query(
      `INSERT INTO config_transfers (kind, format_version, actor_id, status, checksum, summary, error)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [input.kind, input.formatVersion, input.actorId, input.status, input.checksum, JSON.stringify(input.summary ?? {}), input.error ?? null],
    );
    return r.rows[0].id as string;
  }

  async recordChanges(db: Db, transferId: string, changes: readonly TransferChange[]): Promise<void> {
    if (changes.length === 0) return;
    await db.query(
      `INSERT INTO config_transfer_changes (transfer_id, entity, natural_key, action, detail)
       SELECT $1, c.entity, c.natural_key, c.action, c.detail
       FROM unnest($2::text[], $3::text[], $4::text[], $5::jsonb[]) AS c(entity, natural_key, action, detail)`,
      [
        transferId,
        changes.map((c) => c.entity),
        changes.map((c) => c.key),
        changes.map((c) => c.action),
        changes.map((c) => JSON.stringify(c.detail ?? {})),
      ],
    );
  }

  /** The last transfers, newest first: what was exported, what was imported, and how each ended. */
  async list(db: Db, limit: number): Promise<TransferRow[]> {
    const r = await db.query(
      `SELECT t.id, t.kind, t.format_version, t.status, t.checksum, t.summary, t.error, t.created_at, u.full_name AS actor_name
       FROM config_transfers t LEFT JOIN users u ON u.id = t.actor_id
       ORDER BY t.created_at DESC LIMIT $1`,
      [limit],
    );
    return r.rows.map((x) => ({
      id: x.id,
      kind: x.kind,
      formatVersion: x.format_version,
      status: x.status,
      checksum: x.checksum,
      summary: x.summary,
      error: x.error,
      actorName: x.actor_name ?? null,
      at: (x.created_at as Date).toISOString(),
    }));
  }
}
