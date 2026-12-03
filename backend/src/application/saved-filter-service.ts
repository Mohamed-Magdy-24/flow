import type pg from 'pg';
import { notFound } from '../shared/errors.js';
import type { Principal } from '../domain/authorization.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';

export interface SavedFilterParams {
  q?: string | undefined;
  status?: string | undefined;
  type?: string | undefined;
  sort?: 'updated' | 'waiting' | undefined;
}

export interface SavedFilterRow {
  id: string;
  name: string;
  params: SavedFilterParams;
  createdAt: Date;
}

/** Named document-list filter sets owned by one user. */
export class SavedFilterService {
  constructor(private readonly pool: pg.Pool, private readonly audit: AuditRepository) {}

  async list(p: Principal): Promise<SavedFilterRow[]> {
    const r = await this.pool.query(
      `SELECT id, name, params, created_at AS "createdAt" FROM saved_filters WHERE user_id = $1 ORDER BY created_at ASC, id`,
      [p.id],
    );
    return r.rows;
  }

  async create(p: Principal, input: { name: string; params: SavedFilterParams }): Promise<SavedFilterRow> {
    const r = await this.pool.query(
      `INSERT INTO saved_filters (user_id, name, params) VALUES ($1, $2, $3) RETURNING id, name, params, created_at AS "createdAt"`,
      [p.id, input.name.trim(), JSON.stringify(input.params)],
    );
    const row = r.rows[0] as SavedFilterRow;
    await this.audit.append(this.pool, { actorId: p.id, entity: 'saved_filter', entityId: row.id, action: 'create', before: null, after: row });
    return row;
  }

  async remove(p: Principal, id: string): Promise<void> {
    const r = await this.pool.query(`DELETE FROM saved_filters WHERE id = $1 AND user_id = $2 RETURNING id, name, params`, [id, p.id]);
    if (!r.rows[0]) throw notFound('Saved filter not found');
    await this.audit.append(this.pool, { actorId: p.id, entity: 'saved_filter', entityId: id, action: 'delete', before: r.rows[0], after: null });
  }
}
