import type pg from 'pg';
import {
  DestinationNotApprovedError,
  DestinationStatus,
  destinationFromUrl,
  longestContaining,
  type ApprovedDestination,
  type DestinationPurpose,
  type DestinationDecisionStatus,
  type DestinationRow,
} from '../../domain/approved-destination.js';

export type { DestinationRow };
import { withTransaction, type Db } from '../db/pool.js';

interface RawRow {
  id: string; scheme: string; host: string; port: number; base_path: string;
  status: DestinationStatus; purpose: DestinationPurpose; allow_private: boolean;
  note: string | null; requested_by_user_id: string | null; requested_by_name: string | null;
  approved_by_user_id: string | null; approved_at: Date | null;
  revoked_by_user_id: string | null; revoked_at: Date | null;
  created_at: Date; updated_at: Date;
}

const COLUMNS = `d.id, d.scheme, d.host, d.port, d.base_path, d.status, d.purpose,
  d.allow_private, d.note, d.requested_by_user_id, requester.full_name AS requested_by_name,
  d.approved_by_user_id, d.approved_at, d.revoked_by_user_id, d.revoked_at,
  d.created_at, d.updated_at`;
const FROM = `FROM outbound_destinations d
  LEFT JOIN users requester ON requester.id = d.requested_by_user_id`;

function shape(row: RawRow): DestinationRow {
  return {
    kind: 'registry',
    id: row.id,
    scheme: row.scheme === 'https' ? 'https' : 'http',
    host: row.host,
    port: row.port,
    basePath: row.base_path,
    status: row.status,
    purpose: row.purpose,
    allowPrivate: row.allow_private,
    note: row.note,
    requestedByUserId: row.requested_by_user_id,
    requestedByName: row.requested_by_name,
    approvedByUserId: row.approved_by_user_id,
    approvedAt: row.approved_at ? row.approved_at.toISOString() : null,
    revokedByUserId: row.revoked_by_user_id,
    revokedAt: row.revoked_at ? row.revoked_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

/**
 * The registry rows. Reads/writes run inside withTransaction when given the
 * pool: the restrictive RLS policy (112/114) only admits a transaction that
 * pinned a tenant/system context — a bare pool query would see no rows.
 */
export class OutboundDestinationRepository {
  constructor(private readonly pool: pg.Pool) {}

  private async run<T>(db: Db | undefined, fn: (tx: Db) => Promise<T>): Promise<T> {
    if (db && db !== (this.pool as unknown as Db)) return fn(db);
    return withTransaction(this.pool, fn);
  }

  async list(status?: DestinationStatus, db?: Db): Promise<DestinationRow[]> {
    return this.run(db, async (tx) => {
      const r = await tx.query<RawRow>(
        `SELECT ${COLUMNS} ${FROM}
          WHERE ($1::text IS NULL OR d.status = $1)
          ORDER BY CASE d.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
                   d.created_at, d.host, d.base_path`,
        [status ?? null],
      );
      return r.rows.map(shape);
    });
  }

  async byId(id: string, db?: Db): Promise<DestinationRow | null> {
    return this.run(db, async (tx) => {
      const r = await tx.query<RawRow>(`SELECT ${COLUMNS} ${FROM} WHERE d.id = $1`, [id]);
      return r.rows[0] ? shape(r.rows[0]) : null;
    });
  }

  /** Every row for one host; containment/longest-match is judged in the domain, not in SQL. */
  async forHost(host: string, db?: Db): Promise<DestinationRow[]> {
    return this.run(db, async (tx) => {
      const r = await tx.query<RawRow>(`SELECT ${COLUMNS} ${FROM} WHERE d.host = $1`, [host]);
      return r.rows.map(shape);
    });
  }

  /**
   * Registers a configured URL's destination as pending, unless a row covers
   * it. An approved wider row means no new row; a pending/revoked wider row
   * still gets an exact pending row the approver can approve on its own.
   * Returns the governing row (longest containing match).
   */
  async ensurePending(
    url: string,
    purpose: DestinationPurpose,
    requestedByUserId: string | null,
    db?: Db,
    note?: string | null,
  ): Promise<DestinationRow> {
    const wanted = destinationFromUrl(url, 'registry', { status: DestinationStatus.Pending });
    return this.run(db, async (tx) => {
      const existing = await this.forHost(wanted.host, tx);
      const governing = longestContaining(existing, url);
      if (governing && governing.basePath === wanted.basePath
        && governing.scheme === wanted.scheme && governing.port === wanted.port) {
        // The requester's note is what the approver reads; a re-request of the
        // exact destination refreshes it instead of silently dropping it.
        if (note && note !== governing.note) {
          await tx.query('UPDATE outbound_destinations SET note = $2, updated_at = now() WHERE id = $1', [governing.id, note]);
          return (await this.byId(governing.id, tx))!;
        }
        return governing;
      }
      if (governing?.status === DestinationStatus.Approved) return governing;
      const r = await tx.query<RawRow>(
        `INSERT INTO outbound_destinations
           (scheme, host, port, base_path, status, purpose, allow_private, requested_by_user_id, note)
         VALUES ($1, $2, $3, $4, 'pending', $5, $6, $7, $8)
         ON CONFLICT (scheme, host, port, base_path)
           DO UPDATE SET updated_at = now(), note = COALESCE(EXCLUDED.note, outbound_destinations.note)
         RETURNING id`,
        [wanted.scheme, wanted.host, wanted.port, wanted.basePath, purpose,
         wanted.allowPrivate, requestedByUserId, note ?? null],
      );
      const row = await this.byId(r.rows[0]!.id, tx);
      return row!;
    });
  }

  /**
   * The call-time gate: the approved destination governing this URL, or a
   * refusal naming its state. An unregistered URL is registered pending
   * first, then refused — zero outbound, and the approver sees the request.
   */
  async requireApproved(
    url: string,
    purpose: DestinationPurpose,
    requestedByUserId: string | null = null,
    db?: Db,
  ): Promise<ApprovedDestination> {
    const wanted = destinationFromUrl(url, 'registry', { status: DestinationStatus.Pending });
    const existing = await this.forHost(wanted.host, db);
    const governing = longestContaining(existing, url);
    if (governing?.status === DestinationStatus.Approved) return governing as ApprovedDestination;
    if (!governing) await this.ensurePending(url, purpose, requestedByUserId, db);
    const state = governing?.status ?? 'pending';
    throw new DestinationNotApprovedError(state, url);
  }

  async setStatus(
    id: string,
    status: DestinationDecisionStatus,
    actorId: string,
    allowPrivate: boolean | undefined,
    db?: Db,
  ): Promise<DestinationRow | null> {
    return this.run(db, async (tx) => {
      const r = await tx.query<{ id: string }>(
        `UPDATE outbound_destinations SET
           status = $2,
           allow_private = COALESCE($3, allow_private),
           approved_by_user_id = CASE WHEN $2 = 'approved' THEN $4 ELSE approved_by_user_id END,
           approved_at = CASE WHEN $2 = 'approved' THEN now() ELSE approved_at END,
           revoked_by_user_id = CASE WHEN $2 = 'revoked' THEN $4 ELSE NULL END,
           revoked_at = CASE WHEN $2 = 'revoked' THEN now() ELSE NULL END,
           updated_at = now()
         WHERE id = $1 RETURNING id`,
        [id, status, allowPrivate ?? null, actorId],
      );
      return r.rows[0] ? this.byId(id, tx) : null;
    });
  }
}

