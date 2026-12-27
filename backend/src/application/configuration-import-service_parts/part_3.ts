import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import { can, capabilityMap } from '../../domain/capabilities.js';
import type { Principal } from '../../domain/authorization.js';
import { departmentKey, type ConfigAccount, type ConfigurationFile } from '../../domain/configuration-file.js';
import type { TransferChange, TransferEntity } from '../../infrastructure/repositories/config-transfer-repository.js';
import { GLOBAL_SITE } from '../../shared/constants.js';
import { ConfigurationImportService } from './part_0.js';

const __proto_ConfigurationImportService_applyAccounts: ConfigurationImportService['applyAccounts'] = async function(this: ConfigurationImportService, tx: pg.PoolClient, p: Principal, file: ConfigurationFile, refs: { factories: Map<string, { id: string }>; departments: Map<string, string>; types: Map<string, string> }, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void, warnings: string[], accountsNeedingPassword: string[]) {
    const users = new Map<string, { id: string; fullName: string; locale: string; departmentId: string | null }>();
    for (const x of (await tx.query(`SELECT id, lower(email) AS email, full_name, locale, department_id FROM users WHERE status <> 'deleted'`)).rows) {
      users.set(x.email as string, { id: x.id as string, fullName: x.full_name as string, locale: x.locale as string, departmentId: (x.department_id as string | null) ?? null });
    }
    const canTopRoles = can(p, 'users.delete');
    for (const account of file.accounts) {
      const departmentId = account.department ? (refs.departments.get(departmentKey(account.department.siteCode, account.department.nameEn)) ?? null) : null;
      if (account.department && !departmentId) {
        warnings.push(`${account.email}: the department ${departmentKey(account.department.siteCode, account.department.nameEn)} is not in this installation, so it was left unset`);
      }
      const siteIds = account.siteCodes.map((code) => refs.factories.get(code)?.id).filter((id): id is string => id !== undefined);
      const current = users.get(account.email);
      let userId: string;
      if (!current) {
        // No password travels in a configuration file, so a new account is created disabled and the
        // administrator sets a password before the person can sign in.
        const passwordHash = await this.hasher.hash(randomBytes(32).toString('base64url'));
        const r = await tx.query(`INSERT INTO users (email, full_name, password_hash, department_id, locale, status) VALUES ($1, $2, $3, $4, $5, 'disabled') RETURNING id`, [
          account.email,
          account.fullName,
          passwordHash,
          departmentId,
          account.locale,
        ]);
        userId = r.rows[0].id as string;
        users.set(account.email, { id: userId, fullName: account.fullName, locale: account.locale, departmentId });
        accountsNeedingPassword.push(account.email);
        record('account', account.email, 'created', { status: 'disabled' });
      } else {
        userId = current.id;
        const fields: string[] = [];
        if (current.fullName !== account.fullName) fields.push('fullName');
        if (current.locale !== account.locale) fields.push('locale');
        if (departmentId !== null && current.departmentId !== departmentId) fields.push('department');
        if (fields.length === 0) {
          record('account', account.email, 'unchanged');
        } else {
          await tx.query('UPDATE users SET full_name = $2, locale = $3, department_id = $4, updated_at = now() WHERE id = $1', [userId, account.fullName, account.locale, departmentId ?? current.departmentId]);
          record('account', account.email, 'updated', { fields });
        }
      }
      await this.applyAccess(tx, p, account, userId, { siteIds, departmentId, canTopRoles, types: refs.types }, record, warnings);
      await this.applyCapabilities(tx, p, account, userId, refs, record, warnings);
    }
  };
try { ConfigurationImportService.prototype.applyAccounts = __proto_ConfigurationImportService_applyAccounts; } catch { queueMicrotask(() => { ConfigurationImportService.prototype.applyAccounts = __proto_ConfigurationImportService_applyAccounts; }); }

const __proto_ConfigurationImportService_applyCapabilities: ConfigurationImportService['applyCapabilities'] = async function(this: ConfigurationImportService, tx: pg.PoolClient, p: Principal, account: ConfigAccount, userId: string, refs: { factories: Map<string, { id: string }>; departments: Map<string, string> }, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void, warnings: string[]) {
    for (const override of account.capabilities) {
      if (!capabilityMap.has(override.capability)) {
        warnings.push(`${account.email}: the permission ${override.capability} does not exist in this version and was skipped`);
        record('access', `${account.email} permission ${override.capability}`, 'skipped', { reason: 'unknown permission' });
        continue;
      }
      // Creating a document must name its type: a file that grants create without one is granting a
      // wildcard over the action that carries money, so it is skipped and said out loud.
      if (override.capability === 'documents.create' && override.effect === 'allow') {
        warnings.push(`${account.email}: creating a document must name its type, so the create permission was skipped - grant the types instead`);
        record('access', `${account.email} permission ${override.capability}`, 'skipped', { reason: 'create names no type' });
        continue;
      }
      const siteId = override.siteCode ? (refs.factories.get(override.siteCode)?.id ?? null) : null;
      if (override.siteCode && !siteId) {
        warnings.push(`${account.email}: the factory ${override.siteCode} for the permission ${override.capability} is not here, so it was skipped`);
        record('access', `${account.email} permission ${override.capability}`, 'skipped', { reason: 'unknown factory' });
        continue;
      }
      const departmentId = override.department ? (refs.departments.get(departmentKey(override.department.siteCode, override.department.nameEn)) ?? null) : null;
      if (override.department && !departmentId) {
        warnings.push(`${account.email}: the department for the permission ${override.capability} is not here, so it was skipped`);
        record('access', `${account.email} permission ${override.capability}`, 'skipped', { reason: 'unknown department' });
        continue;
      }
      const r = await tx.query(
        `INSERT INTO user_capabilities (user_id, capability, effect, site_id, department_id, set_by, expires_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, now())
         ON CONFLICT (user_id, capability, site_id, department_id)
         DO UPDATE SET effect = EXCLUDED.effect, set_by = EXCLUDED.set_by, expires_at = EXCLUDED.expires_at, updated_at = now()
         WHERE user_capabilities.effect <> EXCLUDED.effect OR user_capabilities.expires_at IS DISTINCT FROM EXCLUDED.expires_at
         RETURNING user_id`,
        [userId, override.capability, override.effect, siteId ?? GLOBAL_SITE, departmentId ?? GLOBAL_SITE, p.id, override.expiresAt ? new Date(override.expiresAt) : null],
      );
      record('access', `${account.email} permission ${override.capability}`, r.rowCount === 1 ? 'updated' : 'unchanged');
    }
  };
try { ConfigurationImportService.prototype.applyCapabilities = __proto_ConfigurationImportService_applyCapabilities; } catch { queueMicrotask(() => { ConfigurationImportService.prototype.applyCapabilities = __proto_ConfigurationImportService_applyCapabilities; }); }

const __proto_ConfigurationImportService_applyBudgets: ConfigurationImportService['applyBudgets'] = async function(this: ConfigurationImportService, tx: pg.PoolClient, p: Principal, file: ConfigurationFile, refs: { departments: Map<string, string>; types: Map<string, string> }, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void, warnings: string[]) {
    for (const budget of file.budgets) {
      const key = `${departmentKey(budget.siteCode, budget.departmentNameEn)} ${budget.typeCode} ${budget.fiscalYear}`;
      const departmentId = refs.departments.get(departmentKey(budget.siteCode, budget.departmentNameEn));
      const typeId = refs.types.get(budget.typeCode);
      if (!departmentId || !typeId) {
        warnings.push(`Budget ${key} skipped: ${departmentId ? 'the document type' : 'the department'} is not in this installation`);
        record('budget', key, 'skipped', { reason: departmentId ? 'unknown document type' : 'unknown department' });
        continue;
      }
      const existing = await tx.query('SELECT allocated, currency FROM department_budgets WHERE department_id = $1 AND doc_type_id = $2 AND fiscal_year = $3', [
        departmentId,
        typeId,
        budget.fiscalYear,
      ]);
      if (existing.rowCount === 0) {
        await tx.query(
          `INSERT INTO department_budgets (department_id, doc_type_id, fiscal_year, allocated, currency, updated_by) VALUES ($1, $2, $3, $4, $5, $6)`,
          [departmentId, typeId, budget.fiscalYear, budget.allocated, budget.currency, p.id],
        );
        record('budget', key, 'created');
        continue;
      }
      const current = existing.rows[0];
      if (Math.round(Number(current.allocated) * 100) / 100 !== budget.allocated || current.currency !== budget.currency) {
        await tx.query('UPDATE department_budgets SET allocated = $4, currency = $5, updated_by = $6, updated_at = now() WHERE department_id = $1 AND doc_type_id = $2 AND fiscal_year = $3', [
          departmentId,
          typeId,
          budget.fiscalYear,
          budget.allocated,
          budget.currency,
          p.id,
        ]);
        record('budget', key, 'updated');
        continue;
      }
      record('budget', key, 'unchanged');
    }
  };
try { ConfigurationImportService.prototype.applyBudgets = __proto_ConfigurationImportService_applyBudgets; } catch { queueMicrotask(() => { ConfigurationImportService.prototype.applyBudgets = __proto_ConfigurationImportService_applyBudgets; }); }
