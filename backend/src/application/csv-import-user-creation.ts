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

/**
 * The default password every imported account starts with, which is what the owner asked for: an
 * administrator uploads the sheet, the person signs in with this, and is made to choose his own
 * before anything else works. It is a known password for every new account until that first change,
 * which is the cost of the arrangement and why the change is a gate rather than a suggestion.
 */
export const IMPORT_DEFAULT_PASSWORD = 'fl-123';

/** Standard role, the default password, and the flag that forces a change at the first sign-in. */
export async function createImportedUser(
  pool: pg.Pool, audit: AuditRepository, hasher: PasswordHasher,
  p: Principal, row: CheckedUser,
): Promise<string> {
  const passwordHash = await hasher.hash(IMPORT_DEFAULT_PASSWORD);
  return withTransaction(pool, async (tx) => {
    const r = await tx.query(
      `INSERT INTO users (email, full_name, password_hash, must_change_password, department_id, job_title, locale, status)
       VALUES ($1, $2, $3, true, $4, $5, $6, 'active') RETURNING id`,
      [row.email, row.fullName, passwordHash, row.departmentId, row.jobTitle || null, row.locale],
    );
    const id = r.rows[0].id as string;
    await tx.query('INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = $2', [id, ROLE.STANDARD_USER]);
    // The audit says plainly that this account exists with a known default password: that is the
    // fact an investigation needs, and it is not written anywhere the password itself could leak.
    await audit.append(tx, {
      actorId: p.id, entity: 'user', entityId: id, action: 'csv_import_create', before: null,
      after: {
        email: row.email, status: AccountStatus.Active, departmentId: row.departmentId,
        defaultPassword: true, mustChangePassword: true,
      },
    });
    return id;
  });
}
