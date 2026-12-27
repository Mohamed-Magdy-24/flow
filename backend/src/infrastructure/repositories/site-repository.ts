import type pg from 'pg';
import type { Db } from '../db/pool.js';

export interface SiteRow {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  address: string | null;
  active: boolean;
}

const map = (r: pg.QueryResultRow): SiteRow => ({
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

  async findSite(db: Db, id: string): Promise<SiteRow | null> {
    const r = await db.query('SELECT * FROM sites WHERE id = $1 FOR UPDATE', [id]);
    return r.rows[0] ? map(r.rows[0]) : null;
  }

  async roleCodesOf(db: Db, userId: string): Promise<string[]> {
    const r = await db.query(
      'SELECT r.code FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 ORDER BY r.code',
      [userId],
    );
    return r.rows.map((x) => x.code as string);
  }

  async siteIdsOf(db: Db, userId: string): Promise<string[]> {
    const r = await db.query('SELECT site_id FROM user_sites WHERE user_id = $1 ORDER BY site_id', [userId]);
    return r.rows.map((x) => x.site_id as string);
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

  async listUsersWithSites(db: Db, includeDisabled = false): Promise<{ id: string; fullName: string; email: string; siteIds: string[]; roleCodes: string[]; departmentId: string | null; status: string }[]> {
    const r = await db.query(
      `SELECT u.id, u.full_name, u.email, u.department_id, u.status,
              COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = u.id), '{}') AS site_ids,
              COALESCE((SELECT array_agg(ro.code) FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id WHERE ur.user_id = u.id), '{}') AS role_codes
       FROM users u WHERE u.status <> 'deleted' AND ($1::boolean OR u.status = 'active') ORDER BY u.full_name`,
      [includeDisabled],
    );
    return r.rows.map((x) => ({ id: x.id, fullName: x.full_name, email: x.email, siteIds: x.site_ids, roleCodes: x.role_codes, departmentId: x.department_id, status: x.status }));
  }

  async listDepartments(db: Db): Promise<DepartmentRow[]> {
    const r = await db.query(`SELECT id, site_id, name_en, name_ar, manager_user_id FROM departments ORDER BY site_id, name_en`);
    return r.rows.map(toDepartment);
  }

  async findDepartment(db: Db, id: string): Promise<DepartmentRow | null> {
    const r = await db.query(`SELECT id, site_id, name_en, name_ar, manager_user_id FROM departments WHERE id = $1`, [id]);
    return r.rows[0] ? toDepartment(r.rows[0]) : null;
  }

  async createDepartment(db: Db, input: { siteId: string; nameEn: string; nameAr: string; managerUserId: string | null }): Promise<DepartmentRow> {
    const r = await db.query(
      `INSERT INTO departments (site_id, name_en, name_ar, manager_user_id) VALUES ($1,$2,$3,$4)
       RETURNING id, site_id, name_en, name_ar, manager_user_id`,
      [input.siteId, input.nameEn, input.nameAr, input.managerUserId],
    );
    return toDepartment(r.rows[0]);
  }

  async updateDepartment(
    db: Db,
    id: string,
    input: { nameEn?: string | undefined; nameAr?: string | undefined; siteId?: string | undefined; managerUserId?: string | null | undefined },
  ): Promise<DepartmentRow | null> {
    const r = await db.query(
      `UPDATE departments SET
         name_en = COALESCE($2, name_en),
         name_ar = COALESCE($3, name_ar),
         site_id = COALESCE($4, site_id),
         manager_user_id = CASE WHEN $5 THEN $6 ELSE manager_user_id END,
         updated_at = now()
       WHERE id = $1
       RETURNING id, site_id, name_en, name_ar, manager_user_id`,
      [id, input.nameEn ?? null, input.nameAr ?? null, input.siteId ?? null, input.managerUserId !== undefined, input.managerUserId ?? null],
    );
    return r.rows[0] ? toDepartment(r.rows[0]) : null;
  }

  async createUser(db: Db, input: { email: string; fullName: string; passwordHash: string; departmentId: string | null }): Promise<{ id: string }> {
    const r = await db.query(`INSERT INTO users (email, full_name, password_hash, department_id) VALUES ($1, $2, $3, $4) RETURNING id`, [
      input.email,
      input.fullName,
      input.passwordHash,
      input.departmentId,
    ]);
    return { id: r.rows[0].id as string };
  }

  async userEmailExists(db: Db, email: string): Promise<boolean> {
    const r = await db.query(`SELECT 1 FROM users WHERE lower(email) = lower($1)`, [email]);
    return r.rowCount === 1;
  }

  async replaceUserRoles(db: Db, userId: string, roleCodes: string[]): Promise<void> {
    await db.query(`DELETE FROM user_roles WHERE user_id = $1`, [userId]);
    if (roleCodes.length > 0) {
      await db.query(`INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = ANY($2)`, [userId, roleCodes]);
    }
  }

  async siteExists(db: Db, id: string): Promise<boolean> {
    const r = await db.query(`SELECT 1 FROM sites WHERE id = $1 AND active`, [id]);
    return r.rowCount === 1;
  }

  async userExists(db: Db, id: string): Promise<boolean> {
    const r = await db.query(`SELECT 1 FROM users WHERE id = $1 AND status = 'active'`, [id]);
    return r.rowCount === 1;
  }

  async departmentExists(db: Db, id: string): Promise<boolean> {
    const r = await db.query(`SELECT 1 FROM departments WHERE id = $1`, [id]);
    return r.rowCount === 1;
  }
}

export interface DepartmentRow {
  id: string;
  siteId: string;
  nameEn: string;
  nameAr: string;
  managerUserId: string | null;
}

function toDepartment(x: {[key: string]: unknown}): DepartmentRow {
  return {
    id: x.id as string,
    siteId: x.site_id as string,
    nameEn: x.name_en as string,
    nameAr: x.name_ar as string,
    managerUserId: (x.manager_user_id as string | null) ?? null,
  };
}
