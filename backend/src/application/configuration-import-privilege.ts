import type pg from 'pg';
import { conflict, forbidden } from '../shared/errors.js';
import { can } from '../domain/capabilities.js';
import type { Principal } from '../domain/authorization.js';
import type { ConfigurationFile } from '../domain/configuration-file.js';
import {
  CHECKER_CAPABILITIES,
  classifyPrivilegeChange,
  type Classification,
} from '../domain/privilege-change/classify.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { checksumOf } from './configuration-export-service.js';
import { configProjection } from './configuration-projection.js';
import type { PrivilegeApplier, PrivilegeChangeService } from './privilege-change-service.js';
import { PrivilegeOutcomeStatus, dryRun, mergeClassifications, pendingOutcome } from './privilege-outcome.js';
import type { PrivilegeChangeRow } from '../infrastructure/repositories/privilege-change-repository.js';
import type { ConfigurationImportService } from './configuration-import-service/configuration-import-service.js';
import type { ImportReport } from './configuration-import-service/run-factories-and-departments.js';

/**
 * Maker-checker for configuration import: the whole file is one proposal,
 * classified on the dry-run write and on the file against the current
 * projection, waiting if either expands. Approval re-runs the write as the
 * maker after the stored file's checksum and the base projection re-check.
 */

/** Who gains, read off the classification diff: accounts, creator roles, stage holders. */
function beneficiaries(
  classification: Classification, candidates: readonly string[],
  accounts: readonly { email: string; siteCodes: readonly string[];
    department: { siteCode: string; nameEn: string } | null }[] = [],
): { emails: string[]; roleCodes: string[] } {
  const emails = new Set<string>();
  const roleCodes = new Set<string>();
  for (const entry of classification.diff) {
    if (entry.direction !== 'expansion' && entry.direction !== 'unknown') continue;
    for (const email of candidates) {
      if (entry.path.startsWith(`account:${email}`)) emails.add(email.toLowerCase());
    }
    // A role definition that widens (#59) benefits everyone holding it.
    const roleDef = entry.path.match(/^role:([a-z][a-z0-9_]*)/);
    if (roleDef) roleCodes.add(roleDef[1]!);
    // A department's incoming manager (#59) gains its stages and reach.
    if (entry.path.startsWith('department:') && typeof entry.after === 'string') {
      emails.add(entry.after.toLowerCase());
    }
    const creator = entry.reason.match(/creator-roles:added:(.+)$/);
    if (creator) for (const code of creator[1]!.split(',')) roleCodes.add(code);
    // A manual rule (#59) for a factory or a department benefits its members.
    if (entry.path.startsWith('accessRule:') && entry.after && typeof entry.after === 'object') {
      const subject = (entry.after as { subject?: { kind?: string; siteCode?: string | null;
        department?: { siteCode: string; nameEn: string } | null } }).subject;
      for (const account of accounts) {
        if (subject?.kind === 'factory' && subject.siteCode && account.siteCodes.includes(subject.siteCode)) {
          emails.add(account.email.toLowerCase());
        }
        if (subject?.kind === 'department' && subject.department && account.department &&
            account.department.siteCode === subject.department.siteCode &&
            account.department.nameEn === subject.department.nameEn) {
          emails.add(account.email.toLowerCase());
        }
      }
    }
    if (entry.path.startsWith('cycle:') && Array.isArray(entry.after)) {
      for (const holder of entry.after as string[]) {
        const [, roleCode, assigneeEmail] = holder.split(':');
        if (roleCode) roleCodes.add(roleCode);
        if (assigneeEmail) emails.add(assigneeEmail.toLowerCase());
      }
    }
  }
  return { emails: [...emails].sort(), roleCodes: [...roleCodes].sort() };
}

/** A restrictive import that denies a checker capability must leave a checker standing. */
async function assertConfigCheckerSurvives(
  privilege: PrivilegeChangeService, tx: pg.PoolClient, classification: Classification,
): Promise<void> {
  const text = JSON.stringify(classification.diff);
  for (const cap of CHECKER_CAPABILITIES) {
    if (text.includes(cap)) await privilege.assertCheckerSurvives(tx, [cap as never]);
  }
}

async function recordApplied(
  svc: ConfigurationImportService, tx: pg.PoolClient, p: Principal,
  file: ConfigurationFile, checksum: string,
  written: Omit<ImportReport, 'transferId' | 'dryRun' | 'checksum'>,
): Promise<string> {
  const transferId = await svc.transfers.record(tx, {
    kind: 'import', formatVersion: file.version, actorId: p.id,
    status: PrivilegeOutcomeStatus.Applied, checksum, summary: written.counts,
  });
  await svc.transfers.recordChanges(tx, transferId, written.changes);
  await svc.audit.append(tx, {
    actorId: p.id, entity: 'configuration', entityId: transferId, action: 'import',
    before: null, after: { checksum, counts: written.counts, warnings: written.warnings.length },
  });
  return transferId;
}

export async function gateConfigImport(
  svc: ConfigurationImportService, privilege: PrivilegeChangeService,
  p: Principal, file: ConfigurationFile, checksum: string,
): Promise<ImportReport> {
  return withTransaction(svc.pool, async (tx) => {
    const before = await configProjection(tx);
    const maker = await tx.query('SELECT email FROM users WHERE id = $1', [p.id]);
    const makerEmail = (maker.rows[0]?.email as string | undefined) ?? null;
    const dry = await dryRun(tx, async () => {
      const report = await svc.write(tx, p, file);
      return { report, after: await configProjection(tx) };
    });
    const makerRoles = p.roles as readonly string[];
    const classification = mergeClassifications(
      classifyPrivilegeChange({ kind: 'config-import', makerId: p.id, makerEmail, makerRoles, before, after: file }),
      classifyPrivilegeChange({ kind: 'config-import', makerId: p.id, makerEmail, makerRoles, before, after: dry.after }),
    );
    if (classification.decision === 'pending') {
      const candidates = [...file.accounts.map((a) => a.email), ...before.accounts.map((a) => a.email),
        ...(file.paperPermissions ?? []).map((g) => g.email),
        ...(file.delegations ?? []).map((d) => d.delegateEmail),
        ...(file.accessRules ?? []).flatMap((r) => (r.subject.email ? [r.subject.email] : [])),
        ...file.departments.flatMap((d) => (d.managerEmail ? [d.managerEmail] : []))];
      const gains = beneficiaries(classification, [...new Set(candidates)], before.accounts);
      const ids = gains.emails.length
        ? (await tx.query('SELECT id FROM users WHERE lower(email) = ANY($1::text[])', [gains.emails])).rows.map((x) => x.id as string)
        : [];
      const id = await privilege.proposeTx(tx, {
        kind: 'config-import', operation: 'import', makerId: p.id, targetId: null, classification,
        beneficiaryUserId: ids.length === 1 ? ids[0]! : null,
        subject: { kind: 'everyone' },
        payload: {
          fileJson: JSON.stringify(file), checksum,
          beneficiaryUserIds: ids, beneficiaryEmails: gains.emails, beneficiaryRoleCodes: gains.roleCodes,
        },
        baseSnapshot: before,
      });
      return {
        ...dry.report, transferId: null, dryRun: false, checksum,
        ...pendingOutcome(id, classification),
      };
    }
    const written = await svc.write(tx, p, file);
    await assertConfigCheckerSurvives(privilege, tx, classification);
    const transferId = await recordApplied(svc, tx, p, file, checksum, written);
    return { ...written, transferId, dryRun: false, checksum, status: PrivilegeOutcomeStatus.Applied };
  });
}

interface ConfigPayload {
  fileJson: string;
  checksum: string;
  beneficiaryUserIds: string[];
  beneficiaryEmails: string[];
  beneficiaryRoleCodes: string[];
}

export function configImportPrivilegeApplier(
  svc: ConfigurationImportService, privilege: PrivilegeChangeService,
): PrivilegeApplier {
  return {
    checkerCapabilities: () => ['admin.configTransfer'],
    assertChecker: async (tx, checker, row: PrivilegeChangeRow) => {
      if (!can(checker, 'admin.configTransfer')) throw forbidden('Only a top approver can check a configuration import');
      const payload = row.payload as unknown as ConfigPayload;
      const me = await tx.query('SELECT lower(email) AS email FROM users WHERE id = $1', [checker.id]);
      const email = me.rows[0]?.email as string | undefined;
      if (payload.beneficiaryUserIds.includes(checker.id)
        || (email && payload.beneficiaryEmails.includes(email))
        || payload.beneficiaryRoleCodes.some((code) => checker.roles.includes(code as never))) {
        throw forbidden('The checker cannot be someone who gains from the import');
      }
    },
    currentBase: (tx) => configProjection(tx),
    apply: async (tx, maker, row: PrivilegeChangeRow) => {
      const payload = row.payload as unknown as ConfigPayload;
      if (checksumOf(payload.fileJson) !== payload.checksum) {
        throw conflict('The stored configuration file does not match its checksum; propose the import again');
      }
      const file = svc.parse(JSON.parse(payload.fileJson) as unknown);
      const written = await svc.write(tx, maker, file);
      await assertConfigCheckerSurvives(privilege, tx, { diff: row.diff } as unknown as Classification);
      const transferId = await recordApplied(svc, tx, maker, file, payload.checksum, written);
      return { transferId, checksum: payload.checksum, counts: written.counts, warnings: written.warnings };
    },
  };
}
