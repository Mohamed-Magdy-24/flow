import type pg from 'pg';
import { parseDefinition } from '../domain/automation-definition.js';
import {
  exportAutomationDefinition,
  importAutomationDefinition,
  type ConfigAutomation,
} from '../domain/configuration-automations.js';
import { WorkflowStatus } from '../domain/automation-status.js';
import type { TransferChange } from '../infrastructure/repositories/config-transfer-repository.js';

type RecordChange = (entity: 'automation', key: string, action: TransferChange['action'], detail?: { [key: string]: unknown }) => void;

/** Every unarchived automation outside the demo tenant (#51), definition from its draft when one is open, else the live version. */
export async function exportAutomations(pool: pg.Pool): Promise<ConfigAutomation[]> {
  const [workflows, users, sites] = await Promise.all([
    pool.query(
      `SELECT w.id, w.name_en, w.name_ar, w.status, s.code AS site_code,
              owner.email AS owner_email, acting.email AS acting_email,
              COALESCE(draft.definition, current.definition) AS definition
       FROM automation_workflows w
       LEFT JOIN sites s ON s.id = w.site_id
       JOIN users owner ON owner.id = w.owner_user_id
       JOIN users acting ON acting.id = w.acting_user_id
       LEFT JOIN automation_versions current ON current.id = w.current_version_id
       LEFT JOIN LATERAL (
         SELECT definition FROM automation_versions
         WHERE workflow_id = w.id AND status = 'draft' ORDER BY version_no DESC LIMIT 1
       ) draft ON true
       WHERE w.archived_at IS NULL AND NOT COALESCE(s.is_demo, false) ORDER BY w.name_en`,
    ),
    pool.query('SELECT id, email FROM users'),
    pool.query('SELECT id, code FROM sites'),
  ]);
  const maps = {
    users: new Map(users.rows.map((r) => [r.id as string, r.email as string])),
    sites: new Map(sites.rows.map((r) => [r.id as string, r.code as string])),
    workflows: new Map(workflows.rows.map((r) => [r.id as string, r.name_en as string])),
  };
  return workflows.rows
    .filter((r) => r.definition !== null && r.definition !== undefined)
    .map((r) => {
      const { definition, strippedHeaders } = exportAutomationDefinition(r.definition, maps);
      return {
        nameEn: r.name_en as string,
        nameAr: r.name_ar as string,
        siteCode: (r.site_code as string | null) ?? null,
        ownerEmail: r.owner_email as string,
        actingEmail: r.acting_email as string,
        status: r.status as ConfigAutomation['status'],
        strippedHeaders,
        definition,
      };
    });
}

const canonical = (value: unknown): string => JSON.stringify(value ?? null);

/**
 * Lands each automation paused with a draft version. An existing workflow
 * with the same English name and owner keeps its live version untouched and
 * gains (or updates) a draft; publishing stays a person's deliberate act in
 * the automation screen, where webhook secrets are re-entered.
 */
export async function applyAutomations(
  tx: pg.PoolClient,
  automations: readonly ConfigAutomation[],
  importerId: string,
  userIdForEmail: (email: string) => Promise<string>,
  record: RecordChange,
  warnings: string[],
): Promise<void> {
  if (automations.length === 0) return;
  const [users, sites, existing] = await Promise.all([
    tx.query('SELECT id, email FROM users'),
    tx.query('SELECT id, code FROM sites'),
    tx.query('SELECT id, name_en, owner_user_id, status FROM automation_workflows WHERE archived_at IS NULL'),
  ]);
  const userByEmail = new Map(users.rows.map((r) => [r.email as string, r.id as string]));
  const siteByCode = new Map(sites.rows.map((r) => [r.code as string, r.id as string]));
  const byNameOwner = new Map(existing.rows.map((r) => [`${r.name_en}\n${r.owner_user_id}`, r]));
  const workflowByName = new Map<string, string | null>();
  for (const r of existing.rows) {
    workflowByName.set(r.name_en as string, workflowByName.has(r.name_en as string) ? null : (r.id as string));
  }

  // Pass 1: a shell per automation, so start_workflow refs between file
  // entries resolve. Shells are paused and versionless until pass 2.
  const shells = new Map<ConfigAutomation, { id: string; created: boolean; status: string }>();
  for (const automation of automations) {
    const ownerId = await userIdForEmail(automation.ownerEmail);
    userByEmail.set(automation.ownerEmail, ownerId);
    const found = byNameOwner.get(`${automation.nameEn}\n${ownerId}`);
    if (found) {
      shells.set(automation, { id: found.id as string, created: false, status: found.status as string });
      continue;
    }
    const actingId = await userIdForEmail(automation.actingEmail);
    userByEmail.set(automation.actingEmail, actingId);
    const siteId = automation.siteCode ? (siteByCode.get(automation.siteCode) ?? null) : null;
    if (automation.siteCode && !siteId) {
      warnings.push(`Automation ${automation.nameEn}: factory ${automation.siteCode} does not exist here, so it was skipped`);
      record('automation', automation.nameEn, 'skipped');
      continue;
    }
    const made = await tx.query(
      `INSERT INTO automation_workflows (name_en, name_ar, site_id, owner_user_id, acting_user_id, status, created_by)
       VALUES ($1, $2, $3, $4, $5, 'paused', $6) RETURNING id`,
      [automation.nameEn, automation.nameAr, siteId, ownerId, actingId, importerId],
    );
    const id = made.rows[0].id as string;
    shells.set(automation, { id, created: true, status: WorkflowStatus.Paused });
    if (!workflowByName.has(automation.nameEn)) workflowByName.set(automation.nameEn, id);
  }

  const maps = {
    users: userByEmail,
    sites: siteByCode,
    workflows: new Map([...workflowByName].filter(([, id]) => id !== null) as [string, string][]),
  };
  for (const automation of automations) {
    const shell = shells.get(automation);
    if (!shell) continue;
    const { definition, unresolved } = importAutomationDefinition(automation.definition, maps);
    const parsed = parseDefinition(definition);
    if (unresolved.length > 0 || !parsed.definition || parsed.issues.length > 0) {
      const why = unresolved.length > 0 ? `unresolved references ${unresolved.join(', ')}` : parsed.issues.map((i) => i.code).join(', ');
      warnings.push(`Automation ${automation.nameEn}: skipped (${why})`);
      if (shell.created) await tx.query('DELETE FROM automation_workflows WHERE id = $1', [shell.id]);
      record('automation', automation.nameEn, 'skipped');
      continue;
    }
    const latest = await tx.query(
      `SELECT id, version_no, status, definition FROM automation_versions
       WHERE workflow_id = $1 ORDER BY version_no DESC LIMIT 1`,
      [shell.id],
    );
    const draft = latest.rows[0]?.status === 'draft' ? latest.rows[0] : null;
    const compareTo = draft ?? latest.rows[0];
    if (compareTo && canonical(compareTo.definition) === canonical(parsed.definition)) {
      record('automation', automation.nameEn, 'unchanged');
    } else if (draft) {
      await tx.query('UPDATE automation_versions SET definition = $1 WHERE id = $2', [JSON.stringify(parsed.definition), draft.id]);
      record('automation', automation.nameEn, 'updated', { landed: 'draft' });
    } else {
      const next = ((latest.rows[0]?.version_no as number | undefined) ?? 0) + 1;
      await tx.query(
        `INSERT INTO automation_versions (workflow_id, version_no, definition, status, created_by)
         VALUES ($1, $2, $3, 'draft', $4)`,
        [shell.id, next, JSON.stringify(parsed.definition), importerId],
      );
      record('automation', automation.nameEn, shell.created ? 'created' : 'updated', { landed: 'paused draft' });
    }
    if (automation.strippedHeaders.length > 0) {
      warnings.push(
        `Automation ${automation.nameEn}: webhook secret/header values never travel in a configuration file (${automation.strippedHeaders.join(', ')}); enter them again before publishing`,
      );
    }
  }
}
