import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import type { Principal } from '../domain/authorization.js';
import { AccountStatus } from '../domain/account-status.js';
import { ROLE } from '../domain/roles.js';
import type { CsvUserRow } from '../domain/csv-import.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { PasswordHasher } from './ports.js';

/** A user row that passed import validation, with its department resolved. */
export interface CheckedUser extends CsvUserRow { departmentId: string | null }

/** Disabled, standard role only, unusable random password — the configuration-import pattern. */
export async function createImportedUser(
  pool: pg.Pool, audit: AuditRepository, hasher: PasswordHasher,
  p: Principal, row: CheckedUser,
): Promise<string> {
  const passwordHash = await hasher.hash(randomBytes(32).toString('base64url'));
  return withTransaction(pool, async (tx) => {
    const r = await tx.query(
      `INSERT INTO users (email, full_name, password_hash, department_id, job_title, locale, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'disabled') RETURNING id`,
      [row.email, row.fullName, passwordHash, row.departmentId, row.jobTitle || null, row.locale],
    );
    const id = r.rows[0].id as string;
    await tx.query('INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = $2', [id, ROLE.STANDARD_USER]);
    await audit.append(tx, {
      actorId: p.id, entity: 'user', entityId: id, action: 'csv_import_create', before: null,
      after: { email: row.email, status: AccountStatus.Disabled, departmentId: row.departmentId },
    });
    return id;
  });
}
