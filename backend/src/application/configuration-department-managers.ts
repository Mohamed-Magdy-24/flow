import type pg from 'pg';
import { departmentKey, type ConfigurationFile } from '../domain/configuration-file.js';
import type { TransferChange, TransferEntity } from '../infrastructure/repositories/config-transfer-repository.js';

type RecordChange = (
  entity: TransferEntity,
  key: string,
  action: TransferChange['action'],
  detail?: { [key: string]: unknown },
) => void;

/**
 * Department managers in the configuration file (#59): the assignment
 * travels by the manager's email, never by id. It lands only on an
 * account this installation already has, active, with access to the
 * department's factory (its own factory grant or an all-factories
 * role) — the same rule the department screen enforces. A manager the
 * file names who is missing, inactive or outside the factory is
 * skipped with a warning and the standing assignment is left exactly
 * as it is: the import never creates the account, never activates it
 * and never grants a factory or a role to make the assignment fit.
 * An explicit null clears the assignment; a department an older file
 * carries without the field is left alone. Runs after the accounts,
 * so factory and role grants the file itself carries have landed —
 * an account the file just created is disabled, so it cannot take a
 * department until an administrator enables it and imports again.
 * The demo tenant never takes a manager from a file.
 */
export async function applyDepartmentManagers(
  tx: pg.PoolClient,
  file: ConfigurationFile,
  departments: Map<string, string>,
  record: RecordChange,
  warnings: string[],
): Promise<void> {
  for (const department of file.departments) {
    if (department.managerEmail === undefined) continue;
    const key = departmentKey(department.siteCode, department.nameEn);
    const departmentId = departments.get(key);
    if (!departmentId) {
      warnings.push(`Department manager for ${key} skipped: the department is not in this installation`);
      record('department_manager', key, 'skipped', { reason: 'unknown department', managerEmail: department.managerEmail });
      continue;
    }
    const current = (await tx.query(
      `SELECT d.site_id, s.is_demo, lower(m.email) AS manager_email
         FROM departments d
         JOIN sites s ON s.id = d.site_id
         LEFT JOIN users m ON m.id = d.manager_user_id AND m.status <> 'deleted'
        WHERE d.id = $1`,
      [departmentId],
    )).rows[0] as { site_id: string; is_demo: boolean; manager_email: string | null };
    if (current.is_demo) {
      warnings.push(`Department manager for ${key} skipped: the demo tenant never travels in a configuration file`);
      record('department_manager', key, 'skipped', { reason: 'demo department', managerEmail: department.managerEmail });
      continue;
    }
    const standing = current.manager_email ?? null;
    if (department.managerEmail === null) {
      if (standing === null) {
        record('department_manager', key, 'unchanged', { managerEmail: null });
        continue;
      }
      await tx.query('UPDATE departments SET manager_user_id = NULL, updated_at = now() WHERE id = $1', [departmentId]);
      record('department_manager', key, 'updated', { managerEmail: null, previousManagerEmail: standing });
      continue;
    }
    if (standing === department.managerEmail) {
      record('department_manager', key, 'unchanged', { managerEmail: standing });
      continue;
    }
    const candidate = (await tx.query(
      `SELECT u.id, u.status,
              (EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = $2)
               OR EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                           WHERE ur.user_id = u.id AND r.all_sites)) AS in_factory
         FROM users u WHERE lower(u.email) = $1 AND u.status <> 'deleted'`,
      [department.managerEmail, current.site_id],
    )).rows[0] as { id: string; status: string; in_factory: boolean } | undefined;
    if (!candidate || candidate.status !== 'active' || !candidate.in_factory) {
      const reason = !candidate
        ? 'unknown manager account'
        : candidate.status !== 'active'
          ? 'manager account not active'
          : 'manager has no access to the factory';
      const why = !candidate
        ? 'is not an account in this installation'
        : candidate.status !== 'active'
          ? 'is not an active account in this installation'
          : `has no access to factory ${department.siteCode}`;
      warnings.push(
        `Department manager for ${key} skipped: ${department.managerEmail} ${why}, so the standing manager was left unchanged`,
      );
      record('department_manager', key, 'skipped', { reason, managerEmail: department.managerEmail });
      continue;
    }
    await tx.query('UPDATE departments SET manager_user_id = $2, updated_at = now() WHERE id = $1', [
      departmentId,
      candidate.id,
    ]);
    record('department_manager', key, standing === null ? 'created' : 'updated', {
      managerEmail: department.managerEmail,
      previousManagerEmail: standing,
    });
  }
}
