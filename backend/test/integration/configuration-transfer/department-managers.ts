import { describe, expect, it } from 'vitest';
import { count, exportConfiguration, h, importFile, tokens } from './setup.js';
import type { ConfigFile } from './setup.js';

const managerOf = async (siteCode: string, nameEn: string): Promise<string | null> =>
  ((await h.value.pool.query(
    `SELECT lower(m.email) AS email FROM departments d
       JOIN sites s ON s.id = d.site_id
       LEFT JOIN users m ON m.id = d.manager_user_id
      WHERE s.code = $1 AND d.name_en = $2`,
    [siteCode, nameEn],
  )).rows[0]?.email as string | null) ?? null;

const setManager = (file: ConfigFile, siteCode: string, nameEn: string, managerEmail: string | null): void => {
  file.departments.find((d) => d.siteCode === siteCode && d.nameEn === nameEn)!.managerEmail = managerEmail;
};

describe('department managers in the configuration file (#59)', () => {
  it('exports each manager by email, and reading the file back changes no manager', async () => {
    const file = await exportConfiguration();
    expect(file.departments.find((d) => d.siteCode === 'BNF' && d.nameEn === 'Production')?.managerEmail)
      .toBe('deptmanager@flow.test');
    expect(file.departments.find((d) => d.siteCode === 'RNF' && d.nameEn === 'Maintenance')?.managerEmail)
      .toBe('deptmanager2@flow.test');
    // No id travels with the assignment.
    expect(JSON.stringify(file.departments)).not.toMatch(/managerUserId|manager_user_id/);

    const preview = await importFile(file, true);
    expect(preview.status).toBe(200);
    expect(preview.body.counts.department_manager).toEqual({
      created: 0, updated: 0, unchanged: file.departments.length, skipped: 0,
    });
    const applied = await importFile(file);
    expect(applied.status).toBe(200);
    expect(applied.body.counts.department_manager).toMatchObject({ created: 0, updated: 0, skipped: 0 });
    expect(await managerOf('BNF', 'Production')).toBe('deptmanager@flow.test');
  });

  it('skips a manager who is missing, inactive or outside the factory, inventing nothing', async () => {
    const file: ConfigFile = structuredClone(await exportConfiguration());
    setManager(file, 'BNF', 'Production', 'ghost.manager@flow.local');
    setManager(file, 'RNF', 'Maintenance', 'employee@flow.test'); // BNF only
    // The account an earlier import created disabled, in ALX/Logistics.
    setManager(file, 'ALX', 'Logistics', 'new.user@flow.local');

    const preview = await importFile(file, true);
    expect(preview.body.counts.department_manager).toMatchObject({ created: 0, updated: 0, skipped: 3 });
    expect(preview.body.warnings.some((w) => w.includes('ghost.manager@flow.local'))).toBe(true);
    expect(preview.body.warnings.some((w) => w.includes('new.user@flow.local') && w.includes('not an active'))).toBe(true);
    expect(preview.body.warnings.some((w) => w.includes('employee@flow.test') && w.includes('no access to factory RNF'))).toBe(true);

    // Naming managers waits for a checker; the helper approves as the GM.
    const applied = await importFile(file);
    expect(applied.status).toBe(200);
    expect(applied.body.counts.department_manager).toMatchObject({ created: 0, updated: 0, skipped: 3 });
    // Standing managers are exactly as they were, no account was created
    // or activated, and nobody was granted a factory to make it fit.
    expect(await managerOf('BNF', 'Production')).toBe('deptmanager@flow.test');
    expect(await managerOf('RNF', 'Maintenance')).toBe('deptmanager2@flow.test');
    expect(await managerOf('ALX', 'Logistics')).toBeNull();
    expect(await count(`SELECT count(*)::int AS n FROM users WHERE lower(email) = 'ghost.manager@flow.local'`)).toBe(0);
    expect((await h.value.pool.query(
      `SELECT status FROM users WHERE lower(email) = 'new.user@flow.local'`)).rows[0].status).toBe('disabled');
    expect(await count(
      `SELECT count(*)::int AS n FROM user_sites us JOIN users u ON u.id = us.user_id
         JOIN sites s ON s.id = us.site_id
        WHERE lower(u.email) = 'employee@flow.test' AND s.code = 'RNF'`)).toBe(0);
    const skipped = applied.body.changes.filter((c) => c.entity === 'department_manager' && c.action === 'skipped');
    expect(skipped.map((c) => c.detail?.reason).sort()).toEqual([
      'manager account not active', 'manager has no access to the factory', 'unknown manager account',
    ]);
  });

  it('waits for a checker to name a manager, then lands department and manager together', async () => {
    const file: ConfigFile = structuredClone(await exportConfiguration());
    file.departments.push({
      siteCode: 'BNF', nameEn: 'Quality', nameAr: 'الجودة', managerEmail: 'employee@flow.test',
    });
    const raw = await h.value.call('POST', '/configuration/import', {
      token: tokens.cfo!, body: { file, dryRun: false },
    }) as unknown as { status: number; body: { privilegeChangeRequestId?: string; reasons?: string[] } };
    // Naming a manager confers the department's stages: nothing applied yet.
    expect(raw.status).toBe(202);
    expect(raw.body.reasons).toContain('config-import:department-manager-added');
    expect(await count(
      `SELECT count(*)::int AS n FROM departments d JOIN sites s ON s.id = d.site_id
        WHERE s.code = 'BNF' AND d.name_en = 'Quality'`)).toBe(0);

    const approved = await h.value.call(
      'POST', `/privilege-changes/${raw.body.privilegeChangeRequestId}/approve`,
      { token: tokens.gm!, body: {} },
    ) as unknown as { status: number; body: { result: { counts: Record<string, { created: number }> } } };
    expect(approved.status).toBe(200);
    expect(approved.body.result.counts.department_manager!.created).toBe(1);
    expect(await managerOf('BNF', 'Quality')).toBe('employee@flow.test');
    // The assignment alone granted no role.
    expect(await count(
      `SELECT count(*)::int AS n FROM user_roles ur JOIN roles r ON r.id = ur.role_id
         JOIN users u ON u.id = ur.user_id
        WHERE lower(u.email) = 'employee@flow.test' AND r.code = 'dept_manager'`)).toBe(0);
  });

  it('clears on an explicit null without a checker, and an older file leaves managers alone', async () => {
    const clearing: ConfigFile = structuredClone(await exportConfiguration());
    setManager(clearing, 'BNF', 'Quality', null);
    const raw = await h.value.call('POST', '/configuration/import', {
      token: tokens.cfo!, body: { file: clearing, dryRun: false },
    }) as unknown as { status: number; body: { counts: Record<string, { updated: number }> } };
    // Clearing only restricts, so it lands at once.
    expect(raw.status).toBe(200);
    expect(raw.body.counts.department_manager!.updated).toBe(1);
    expect(await managerOf('BNF', 'Quality')).toBeNull();

    // Standing manager restored directly; a file written before managers
    // travelled carries no field and must not clear or move anyone.
    await h.value.pool.query(
      `UPDATE departments SET manager_user_id = (SELECT id FROM users WHERE lower(email) = 'employee@flow.test')
        WHERE name_en = 'Quality'`);
    const older: ConfigFile = structuredClone(await exportConfiguration());
    for (const department of older.departments) delete department.managerEmail;
    const applied = await importFile(older);
    expect(applied.status).toBe(200);
    expect(applied.body.counts.department_manager).toEqual({
      created: 0, updated: 0, unchanged: 0, skipped: 0,
    });
    expect(await managerOf('BNF', 'Quality')).toBe('employee@flow.test');
    await h.value.pool.query(`UPDATE departments SET manager_user_id = NULL WHERE name_en = 'Quality'`);
  });

  it('never exports or imports a demo department manager', async () => {
    const site = (await h.value.pool.query(
      `INSERT INTO sites (code, name_en, name_ar, is_demo) VALUES ('DMX', 'Demo', 'تجريبي', true) RETURNING id`,
    )).rows[0];
    await h.value.pool.query(
      `INSERT INTO departments (site_id, name_en, name_ar, manager_user_id)
       VALUES ($1, 'Demo Office', 'مكتب تجريبي',
               (SELECT id FROM users WHERE lower(email) = 'employee@flow.test'))`,
      [site.id],
    );
    try {
      const file = await exportConfiguration();
      expect(file.factories.some((f) => f.code === 'DMX')).toBe(false);
      expect(file.departments.some((d) => d.siteCode === 'DMX')).toBe(false);

      const naming: ConfigFile = structuredClone(file);
      naming.departments.push({
        siteCode: 'DMX', nameEn: 'Demo Office', nameAr: 'مكتب تجريبي', managerEmail: 'finance@flow.test',
      });
      const applied = await importFile(naming);
      expect(applied.status).toBe(200);
      expect(applied.body.counts.department_manager).toMatchObject({ created: 0, updated: 0, skipped: 1 });
      expect(applied.body.warnings.some((w) => w.includes('demo tenant'))).toBe(true);
      expect(await managerOf('DMX', 'Demo Office')).toBe('employee@flow.test');
    } finally {
      await h.value.pool.query('DELETE FROM departments WHERE site_id = $1', [site.id]);
      await h.value.pool.query('DELETE FROM sites WHERE id = $1', [site.id]);
    }
  });
});
