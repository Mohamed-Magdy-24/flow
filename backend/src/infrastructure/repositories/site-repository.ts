import type { Db } from '../db/pool.js';

export interface SiteRow {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  address: string | null;
  active: boolean;
}

const map = (r: Record<string, any>): SiteRow => ({
  id: r.id,
  code: r.code,
  nameEn: r.name_en,
  nameAr: r.name_ar,
  address: r.address,
  active: r.active,
});

export class SiteRepository {
  async listAll(db: Db): Promise<SiteRow[]> {
    return (await db.query('SELECT * FROM sites ORDER BY code')).rows.map(map);
  }

  async listForUser(db: Db, userId: string, allSites: boolean): Promise<SiteRow[]> {
    const r = allSites
      ? await db.query('SELECT * FROM sites WHERE active ORDER BY code')
      : await db.query(
          'SELECT s.* FROM sites s JOIN user_sites us ON us.site_id = s.id WHERE us.user_id = $1 AND s.active ORDER BY s.code',
          [userId],
        );
    return r.rows.map(map);
  }

  async create(db: Db, p: { code: string; nameEn: string; nameAr: string; address?: string | undefined }): Promise<SiteRow> {
    const r = await db.query(
      'INSERT INTO sites (code, name_en, name_ar, address) VALUES ($1, $2, $3, $4) RETURNING *',
      [p.code, p.nameEn, p.nameAr, p.address ?? null],
    );
    return map(r.rows[0]);
  }

  async update(
    db: Db,
    id: string,
    p: { nameEn?: string | undefined; nameAr?: string | undefined; address?: string | undefined; active?: boolean | undefined },
  ): Promise<SiteRow | null> {
    const r = await db.query(
      `UPDATE sites SET
         name_en = COALESCE($2, name_en), name_ar = COALESCE($3, name_ar),
         address = COALESCE($4, address), active = COALESCE($5, active), updated_at = now()
       WHERE id = $1 RETURNING *`,
      [id, p.nameEn ?? null, p.nameAr ?? null, p.address ?? null, p.active ?? null],
    );
    return r.rows[0] ? map(r.rows[0]) : null;
  }

  async replaceUserSites(db: Db, userId: string, siteIds: string[], assignedBy: string): Promise<void> {
    await db.query('DELETE FROM user_sites WHERE user_id = $1', [userId]);
    for (const [i, siteId] of siteIds.entries()) {
      await db.query(
        'INSERT INTO user_sites (user_id, site_id, is_default, assigned_by) VALUES ($1, $2, $3, $4)',
        [userId, siteId, i === 0, assignedBy],
      );
    }
  }

  async countExisting(db: Db, siteIds: string[]): Promise<number> {
    const r = await db.query('SELECT count(*)::int AS n FROM sites WHERE id = ANY($1::uuid[]) AND active', [siteIds]);
    return r.rows[0].n;
  }

  async listUsersWithSites(db: Db): Promise<{ id: string; fullName: string; email: string; siteIds: string[] }[]> {
    const r = await db.query(
      `SELECT u.id, u.full_name, u.email,
              COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = u.id), '{}') AS site_ids
       FROM users u WHERE u.status = 'active' ORDER BY u.full_name`,
    );
    return r.rows.map((x) => ({ id: x.id, fullName: x.full_name, email: x.email, siteIds: x.site_ids }));
  }
}
