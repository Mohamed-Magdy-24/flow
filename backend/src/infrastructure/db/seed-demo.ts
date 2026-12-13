import type pg from 'pg';
import { hashPassword } from '../security/password.js';
import { withTransaction } from './pool.js';
import { DEPARTMENT_CLAIMED_ROLE, FACTORY_CLAIMED_ROLE, GLOBAL_CLAIMED_ROLES } from '../../domain/role-claims.js';

const CLAIMED_ROLE_CODES: readonly string[] = [...GLOBAL_CLAIMED_ROLES, FACTORY_CLAIMED_ROLE, DEPARTMENT_CLAIMED_ROLE];

export interface DemoUser {
  key: string;
  fullName: string;
  roles: string[];
  site: 'BNF' | 'RNF' | 'BOTH';
  department?: 'D1' | 'D2';
  managesDepartment?: 'D1' | 'D2';
}

export const DEMO_USERS: DemoUser[] = [
  { key: 'employee', fullName: 'Hana Employee', roles: ['standard_user'], site: 'BNF', department: 'D1' },
  { key: 'employee2', fullName: 'Omar Employee', roles: ['standard_user'], site: 'RNF', department: 'D2' },
  { key: 'deptmanager', fullName: 'Dina Department Manager', roles: ['standard_user', 'dept_manager'], site: 'BNF', department: 'D1', managesDepartment: 'D1' },
  { key: 'deptmanager2', fullName: 'Mona Department Manager', roles: ['standard_user', 'dept_manager'], site: 'RNF', department: 'D2', managesDepartment: 'D2' },
  { key: 'factorymanager', fullName: 'Fadi Factory Manager', roles: ['standard_user', 'factory_manager'], site: 'BNF' },
  { key: 'factorymanager2', fullName: 'Farah Factory Manager', roles: ['standard_user', 'factory_manager'], site: 'RNF' },
  { key: 'accountsadmin', fullName: 'Adel Accounts Admin', roles: ['standard_user', 'accounts_admin'], site: 'BOTH' },
  { key: 'accountant', fullName: 'Amal Accountant', roles: ['standard_user', 'accountant'], site: 'BOTH' },
  { key: 'supervisor', fullName: 'Sami Supervisor', roles: ['standard_user', 'accounts_supervisor'], site: 'BOTH' },
  { key: 'accountsmanager', fullName: 'Nour Accounts Manager', roles: ['standard_user', 'accounts_manager'], site: 'BOTH' },
  { key: 'finance', fullName: 'Fares Finance Manager', roles: ['standard_user', 'finance_manager'], site: 'BOTH' },
  { key: 'treasury', fullName: 'Tarek Treasury Manager', roles: ['standard_user', 'treasury_manager'], site: 'BOTH' },
  { key: 'treasuryofficer', fullName: 'Rania Treasury Officer', roles: ['standard_user', 'treasury_officer'], site: 'BOTH' },
  { key: 'cfo', fullName: 'Chadi CFO', roles: ['standard_user', 'cfo'], site: 'BOTH' },
  { key: 'gm', fullName: 'Gamal General Manager', roles: ['standard_user', 'gm'], site: 'BOTH' },
];

/** Demo and test accounts covering the whole approval chain. Never used in production seeding. */
export async function seedDemo(pool: pg.Pool, password: string, emailDomain: string): Promise<Record<string, string>> {
  const hashed = await hashPassword(password);
  const ids: Record<string, string> = {};
  await withTransaction(pool, async (tx) => {
    await tx.query(
      `INSERT INTO sites (code, name_en, name_ar) VALUES ('BNF', 'BNF', 'BNF'), ('RNF', 'RNF', 'RNF')
       ON CONFLICT (code) DO NOTHING`,
    );
    const dep: Record<string, string> = {};
    for (const [key, site, en, ar] of [
      ['D1', 'BNF', 'Production', 'الإنتاج'],
      ['D2', 'RNF', 'Maintenance', 'الصيانة'],
    ] as const) {
      const found = await tx.query('SELECT d.id FROM departments d JOIN sites s ON s.id = d.site_id WHERE s.code = $1 AND d.name_en = $2', [site, en]);
      dep[key] =
        found.rows[0]?.id ??
        (await tx.query('INSERT INTO departments (site_id, name_en, name_ar) VALUES ((SELECT id FROM sites WHERE code = $1), $2, $3) RETURNING id', [site, en, ar])).rows[0].id;
    }
    for (const u of DEMO_USERS) {
      const email = `${u.key}@${emailDomain}`;
      const r = await tx.query(
        `INSERT INTO users (email, full_name, password_hash, department_id) VALUES ($1, $2, $3, $4)
         ON CONFLICT ((lower(email))) DO UPDATE SET full_name = $2 RETURNING id`,
        [email, u.fullName, hashed, u.department ? dep[u.department] : null],
      );
      const id = r.rows[0].id as string;
      ids[u.key] = id;
      await tx.query('DELETE FROM user_roles WHERE user_id = $1', [id]);
      await tx.query('INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = ANY($2::text[])', [id, u.roles]);
      await tx.query('DELETE FROM user_sites WHERE user_id = $1', [id]);
      await tx.query(
        `INSERT INTO user_sites (user_id, site_id, is_default)
         SELECT $1, s.id, row_number() OVER (ORDER BY s.code) = 1 FROM sites s WHERE ($2 = 'BOTH' AND s.code IN ('BNF', 'RNF')) OR s.code = $2`,
        [id, u.site],
      );
      if (u.managesDepartment) await tx.query('UPDATE departments SET manager_user_id = $1 WHERE id = $2', [id, dep[u.managesDepartment]]);
    }
    // Demo accounts stand in for accounts an approver already set up: every creation right is an
    // explicit type grant, since the normal-user role alone creates nothing.
    for (const key of Object.keys(ids)) {
      await tx.query(
        `INSERT INTO user_type_grants (user_id, doc_type_id, granted_by)
         SELECT $1, t.id, $2 FROM document_types t ON CONFLICT DO NOTHING`,
        [ids[key], ids['cfo']],
      );
    }
    // Paper rights, exactly as the access screen sets them: creating and printing in the account's
    // own factories, receiving there for the accounts that record the paper original, and a send
    // route from each of their factories to the other one.
    const paperHolders = ['cfo', 'gm', 'accountsadmin', 'accountsmanager', 'finance'];
    for (const key of Object.keys(ids)) {
      const holdsPaper = paperHolders.includes(key);
      await tx.query(
        `INSERT INTO paper_permissions (user_id, permission, direction, site_id, granted_by)
         SELECT $1, k.permission, 'site', us.site_id, $2
         FROM user_sites us
         CROSS JOIN (VALUES ('papers.create'), ('papers.print'), ('papers.receive')) AS k(permission)
         WHERE us.user_id = $1 AND ($3::boolean OR k.permission <> 'papers.receive')
         ON CONFLICT DO NOTHING`,
        [ids[key], ids['cfo'], holdsPaper],
      );
      if (!holdsPaper) continue;
      await tx.query(
        `INSERT INTO paper_permissions (user_id, permission, direction, site_id, counterpart_site_id, granted_by)
         SELECT a.user_id, 'papers.send', 'route', a.site_id, b.site_id, $2
         FROM user_sites a JOIN user_sites b ON b.user_id = a.user_id AND b.site_id <> a.site_id
         WHERE a.user_id = $1
         ON CONFLICT DO NOTHING`,
        [ids[key], ids['cfo']],
      );
    }
    // Demo accounts hold their role claims exactly like accounts created through the app.
    for (const u of DEMO_USERS) {
      await tx.query(
        `INSERT INTO role_claims (role_code, user_id, site_id, department_id)
         SELECT code, $1,
                CASE WHEN code = 'factory_manager' THEN (SELECT us.site_id FROM user_sites us WHERE us.user_id = $1 AND us.is_default) END,
                CASE WHEN code = 'dept_manager' THEN (SELECT department_id FROM users WHERE id = $1) END
         FROM unnest($2::text[]) AS code
         WHERE code = ANY($3::text[])
         ON CONFLICT DO NOTHING`,
        [ids[u.key], u.roles, CLAIMED_ROLE_CODES],
      );
    }
  });
  return ids;
}
