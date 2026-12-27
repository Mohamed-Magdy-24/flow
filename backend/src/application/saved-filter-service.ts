import type pg from 'pg';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import { resolveScopeSiteIds, siteScope, type Principal } from '../domain/authorization.js';
import type { DocumentFilterParams } from '../domain/document-filters.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';

export type SavedFilterParams = DocumentFilterParams;

export interface SavedFilterShare {
  id: string;
  subjectKind: 'user' | 'role' | 'site';
  subjectUserId: string | null;
  subjectUserName: string | null;
  subjectRole: string | null;
  subjectSiteId: string | null;
  subjectSiteCode: string | null;
  createdAt: Date;
}

export interface SavedFilterRow {
  id: string;
  name: string;
  params: SavedFilterParams;
  createdAt: Date;
  updatedAt: Date;
  /** True when the reader owns it. A shared filter is read-only for everyone else. */
  mine: boolean;
  ownerId: string;
  ownerName: string;
  /** Who the owner shared it with. Only the owner is shown the list. */
  shares: SavedFilterShare[];
}

export interface ShareSavedFilterInput {
  subjectKind: 'user' | 'role' | 'site';
  userId?: string | undefined;
  role?: string | undefined;
  siteId?: string | undefined;
}

const FILTER_COLUMNS = `f.id, f.name, f.params, f.created_at AS "createdAt", f.updated_at AS "updatedAt",
  f.user_id AS "ownerId", owner.full_name AS "ownerName", (f.user_id = $1) AS mine`;

/**
 * Named document-list filter sets. A filter is private to its owner until the
 * owner shares it with one named person, one role, or one factory — the same
 * three subjects an integration share names. Sharing lets the recipient apply
 * the filter and nothing more: it grants no document access, so the list's
 * own visibility and field rules still decide what applying it returns, and a
 * filter naming a factory, creator or handler the recipient may not reach is
 * refused by the list exactly as if they had typed it themselves. Only the
 * owner may rename, edit, share, unshare or delete; a recipient who tries is
 * refused, and someone the filter was never shared with cannot tell it exists.
 */
export class SavedFilterService {
  constructor(private readonly pool: pg.Pool, private readonly audit: AuditRepository) {}

  async list(p: Principal): Promise<SavedFilterRow[]> {
    const resolved = await resolveScopeSiteIds(this.pool, siteScope(p));
    const r = await this.pool.query(
      `SELECT ${FILTER_COLUMNS} FROM saved_filters f JOIN users owner ON owner.id = f.user_id
       WHERE f.user_id = $1
          OR EXISTS (
            SELECT 1 FROM saved_filter_shares sh
            WHERE sh.saved_filter_id = f.id AND sh.revoked_at IS NULL
              AND ((sh.subject_kind = 'user' AND sh.subject_user_id = $1)
                OR (sh.subject_kind = 'role' AND sh.subject_role = ANY($2::text[]))
                OR (sh.subject_kind = 'site' AND ($3::boolean OR sh.subject_site_id = ANY($4::uuid[])))))
       ORDER BY f.created_at ASC, f.id`,
      [p.id, [...p.roles], resolved === null, resolved ?? []],
    );
    const rows = r.rows as Omit<SavedFilterRow, 'shares'>[];
    const mine = rows.filter((row) => row.mine).map((row) => row.id);
    const shares = mine.length > 0 ? await this.sharesOf(mine) : new Map<string, SavedFilterShare[]>();
    return rows.map((row) => ({ ...row, shares: row.mine ? (shares.get(row.id) ?? []) : [] }));
  }

  private async sharesOf(filterIds: string[]): Promise<Map<string, SavedFilterShare[]>> {
    const r = await this.pool.query(
      `SELECT sh.id, sh.saved_filter_id, sh.subject_kind AS "subjectKind", sh.subject_user_id AS "subjectUserId",
              u.full_name AS "subjectUserName", sh.subject_role AS "subjectRole",
              sh.subject_site_id AS "subjectSiteId", s.code AS "subjectSiteCode", sh.created_at AS "createdAt"
       FROM saved_filter_shares sh
       LEFT JOIN users u ON u.id = sh.subject_user_id
       LEFT JOIN sites s ON s.id = sh.subject_site_id
       WHERE sh.saved_filter_id = ANY($1::uuid[]) AND sh.revoked_at IS NULL
       ORDER BY sh.created_at ASC, sh.id`,
      [filterIds],
    );
    const out = new Map<string, SavedFilterShare[]>();
    for (const row of r.rows as (SavedFilterShare & { saved_filter_id: string })[]) {
      const { saved_filter_id, ...share } = row;
      out.set(saved_filter_id, [...(out.get(saved_filter_id) ?? []), share]);
    }
    return out;
  }

  private async one(p: Principal, id: string): Promise<SavedFilterRow> {
    const found = (await this.list(p)).find((row) => row.id === id);
    if (!found) throw notFound('Saved filter not found');
    return found;
  }

  /** The filter, when the reader owns it. A recipient is refused; a stranger gets not-found. */
  private async owned(p: Principal, id: string): Promise<SavedFilterRow> {
    const row = await this.one(p, id);
    if (!row.mine) throw forbidden('Only the owner of a saved filter may change it');
    return row;
  }

  async create(p: Principal, input: { name: string; params: SavedFilterParams }): Promise<SavedFilterRow> {
    const r = await this.pool.query(
      `INSERT INTO saved_filters (user_id, name, params) VALUES ($1, $2, $3) RETURNING id`,
      [p.id, input.name.trim(), JSON.stringify(input.params)],
    );
    const row = await this.one(p, r.rows[0].id as string);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'saved_filter', entityId: row.id, action: 'create', before: null, after: row });
    return row;
  }

  /** Rename, replace the filter set, or both. At least one of the two must be named. */
  async update(p: Principal, id: string, input: { name?: string | undefined; params?: SavedFilterParams | undefined }): Promise<SavedFilterRow> {
    const before = await this.owned(p, id);
    if (input.name === undefined && input.params === undefined) throw invalid('Name the new name, the new filters, or both');
    await this.pool.query(
      `UPDATE saved_filters SET name = $3, params = $4, updated_at = now() WHERE id = $1 AND user_id = $2`,
      [id, p.id, input.name?.trim() ?? before.name, JSON.stringify(input.params ?? before.params)],
    );
    const row = await this.one(p, id);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'saved_filter', entityId: id, action: 'update', before, after: row });
    return row;
  }

  async share(p: Principal, id: string, input: ShareSavedFilterInput): Promise<SavedFilterRow> {
    const before = await this.owned(p, id);
    const subject = await this.checkedSubject(p, input);
    // Sharing again with the same subject is the same grant, not a second one.
    await this.pool.query(
      `INSERT INTO saved_filter_shares (saved_filter_id, subject_kind, subject_user_id, subject_role, subject_site_id, shared_by_user_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (saved_filter_id, subject_kind,
         COALESCE(subject_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
         COALESCE(subject_role, ''),
         COALESCE(subject_site_id, '00000000-0000-0000-0000-000000000000'::uuid))
         WHERE revoked_at IS NULL
       DO NOTHING`,
      [id, subject.kind, subject.userId, subject.role, subject.siteId, p.id],
    );
    const row = await this.one(p, id);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'saved_filter', entityId: id, action: 'share', before, after: row });
    return row;
  }

  async unshare(p: Principal, id: string, shareId: string): Promise<SavedFilterRow> {
    const before = await this.owned(p, id);
    const r = await this.pool.query(
      `UPDATE saved_filter_shares SET revoked_at = now(), revoked_by_user_id = $3
       WHERE id = $1 AND saved_filter_id = $2 AND revoked_at IS NULL RETURNING id`,
      [shareId, id, p.id],
    );
    if (!r.rows[0]) throw notFound('Share not found');
    const row = await this.one(p, id);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'saved_filter', entityId: id, action: 'revoke_share', before, after: row });
    return row;
  }

  /** Exactly one subject, and one that exists: a share to nobody is a mistake, not a grant. */
  private async checkedSubject(
    p: Principal,
    input: ShareSavedFilterInput,
  ): Promise<{ kind: 'user' | 'role' | 'site'; userId: string | null; role: string | null; siteId: string | null }> {
    const named = [input.userId, input.role, input.siteId].filter((v) => v !== undefined).length;
    if (named !== 1) throw invalid('Share with exactly one person, role or factory');
    if (input.subjectKind === 'user') {
      if (!input.userId) throw invalid('Name the person to share with', { userId: 'required' });
      if (input.userId === p.id) throw invalid('This filter is already yours');
      const r = await this.pool.query(`SELECT 1 FROM users WHERE id = $1 AND status = 'active'`, [input.userId]);
      if (!r.rows[0]) throw invalid('That person does not exist', { userId: 'not_found' });
      return { kind: 'user', userId: input.userId, role: null, siteId: null };
    }
    if (input.subjectKind === 'role') {
      if (!input.role) throw invalid('Name the role to share with', { role: 'required' });
      const r = await this.pool.query(`SELECT 1 FROM roles WHERE code = $1`, [input.role]);
      if (!r.rows[0]) throw invalid('That role does not exist', { role: 'not_found' });
      return { kind: 'role', userId: null, role: input.role, siteId: null };
    }
    if (!input.siteId) throw invalid('Name the factory to share with', { siteId: 'required' });
    const r = await this.pool.query(`SELECT 1 FROM sites WHERE id = $1`, [input.siteId]);
    if (!r.rows[0]) throw invalid('That factory does not exist', { siteId: 'not_found' });
    return { kind: 'site', userId: null, role: null, siteId: input.siteId };
  }

  async remove(p: Principal, id: string): Promise<void> {
    const before = await this.owned(p, id);
    await this.pool.query(`DELETE FROM saved_filters WHERE id = $1 AND user_id = $2`, [id, p.id]);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'saved_filter', entityId: id, action: 'delete', before, after: null });
  }
}
