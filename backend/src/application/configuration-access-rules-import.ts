import type pg from 'pg';
import type { ConfigAccessRule } from '../domain/configuration-file.js';
import { isKnownAction } from '../domain/rules/actions.js';
import type { Condition } from '../domain/rules/condition.js';
import { ID_FACTS, mapCondition, readManualAccessRules } from './configuration-access-rules.js';
import { realSiteId, travelRefs, type RecordChange, type TravelRefs } from './configuration-travel-refs.js';

/**
 * Lands the file's manual rules after the accounts, factories,
 * departments, types and cycles they name. Additive: a rule the file
 * does not mention is left standing, a rule already here under its code
 * with the same content is unchanged, and a code held by different
 * content is skipped with a warning — an import never rewrites a rule
 * someone here wrote. A rule naming a person, role, factory, department,
 * type or stage this installation does not have (or the demo tenant),
 * an unknown action, or one already expired, is skipped with a warning.
 * A new allow widens its subject, so the privilege classifier reads
 * these in the projection and a widening file waits for a checker.
 */
export async function applyAccessRules(
  tx: pg.PoolClient,
  rules: readonly ConfigAccessRule[],
  cycles: Map<string, { id: string }>,
  departments: Map<string, string>,
  createdBy: string,
  record: RecordChange<'access_rule'>,
  warnings: string[],
): Promise<void> {
  if (rules.length === 0) return;
  const refs = await travelRefs(tx);
  const roles = new Set<string>((await tx.query('SELECT code FROM roles')).rows.map((x) => x.code as string));
  const heldByCode = new Map<string, ConfigAccessRule>(
    (await readManualAccessRules(tx, false)).map((r) => [r.code, r]),
  );
  const allCodes = new Set<string>(
    (await tx.query('SELECT code FROM access_rules')).rows.map((x) => x.code as string),
  );
  const twins = new Set<string>([...heldByCode.values()].map((r) => shapeOf(r)));
  const now = Date.now();
  for (const rule of rules) {
    const skip = (warning: string, reason: string): void => {
      warnings.push(warning);
      record('access_rule', rule.code, 'skipped', { reason });
    };
    if (rule.expiresAt && Date.parse(rule.expiresAt) <= now) {
      skip(`Access rule ${rule.code} skipped: it has already expired`, 'already expired');
      continue;
    }
    if (rule.action !== '*' && !isKnownAction(rule.action)) {
      skip(`Access rule ${rule.code} skipped: unknown action ${rule.action}`, 'unknown action');
      continue;
    }
    const held = heldByCode.get(rule.code);
    if (held || allCodes.has(rule.code)) {
      if (held && shapeOf(held) === shapeOf(rule)) record('access_rule', rule.code, 'unchanged');
      else skip(`Access rule ${rule.code} skipped: that code already names a different rule here`, 'code held');
      continue;
    }
    if (twins.has(shapeOf(rule))) {
      record('access_rule', rule.code, 'unchanged', { twin: true });
      continue;
    }
    const columns = await columnsIn(tx, rule, refs, roles, cycles, departments);
    if (!columns) {
      skip(`Access rule ${rule.code} skipped: it names something this installation does not have`, 'unknown name');
      continue;
    }
    await tx.query(
      `INSERT INTO access_rules (code, subject_kind, subject_user_id, subject_role_code, subject_site_id,
         subject_department_id, action, resource_kind, resource_site_id, resource_department_id,
         resource_document_type_id, resource_step_id, resource_name, resource_counterpart_site_id,
         condition, effect, hard_deny, priority, expires_at, origin, note, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,'manual',$20,$21)`,
      [rule.code, ...columns, createdBy],
    );
    heldByCode.set(rule.code, rule);
    allCodes.add(rule.code);
    twins.add(shapeOf(rule));
    record('access_rule', rule.code, 'created');
  }
}

/** The rule's content without its code, canonically ordered, for held/twin comparison. */
const shapeOf = (rule: ConfigAccessRule): string =>
  JSON.stringify(rule, (key, value: unknown) => {
    if (key === 'code') return undefined;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return Object.fromEntries(Object.entries(value as { [key: string]: unknown }).sort(([a], [b]) => a.localeCompare(b)));
    }
    return value;
  });

async function columnsIn(
  tx: pg.PoolClient,
  rule: ConfigAccessRule,
  refs: TravelRefs,
  roles: Set<string>,
  cycles: Map<string, { id: string }>,
  departments: Map<string, string>,
): Promise<unknown[] | null> {
  const deptId = (d: { siteCode: string; nameEn: string } | null): string | null =>
    d && !refs.demoSiteCodes.has(d.siteCode) ? (departments.get(`${d.siteCode}/${d.nameEn}`) ?? null) : null;
  const s = rule.subject;
  const subjectUser = s.kind === 'person' && s.email ? refs.userIdByEmail.get(s.email) : null;
  const subjectSite = s.kind === 'factory' && s.siteCode ? realSiteId(refs, s.siteCode) : null;
  const subjectDept = s.kind === 'department' ? deptId(s.department) : null;
  if ((s.kind === 'person' && !subjectUser) || (s.kind === 'factory' && !subjectSite) ||
      (s.kind === 'department' && !subjectDept) ||
      (s.kind === 'role' && !(s.roleCode && roles.has(s.roleCode)))) return null;
  const r = rule.resource;
  const resourceSite = (r.kind === 'factory' || r.kind === 'route') && r.siteCode ? realSiteId(refs, r.siteCode) : null;
  const counterpart = r.kind === 'route' && r.counterpartSiteCode ? realSiteId(refs, r.counterpartSiteCode) : null;
  const resourceDept = r.kind === 'department' ? deptId(r.department) : null;
  const resourceType = r.kind === 'documentType' && r.typeCode ? refs.typeIdByCode.get(r.typeCode) : null;
  let resourceStep: string | null = null;
  if (r.kind === 'step' && r.cycleCode && r.stepNo) {
    const cycle = cycles.get(r.cycleCode);
    const found = cycle
      ? await tx.query('SELECT id FROM workflow_steps WHERE workflow_id = $1 AND step_no = $2', [cycle.id, r.stepNo])
      : await tx.query(
          `SELECT ws.id FROM workflow_steps ws JOIN workflows w ON w.id = ws.workflow_id
            WHERE w.code = $1 AND ws.step_no = $2`, [r.cycleCode, r.stepNo]);
    resourceStep = (found.rows[0]?.id as string | undefined) ?? null;
  }
  if (((r.kind === 'factory' || r.kind === 'route') && !resourceSite) ||
      (r.kind === 'route' && !counterpart) || (r.kind === 'department' && !resourceDept) ||
      (r.kind === 'documentType' && !resourceType) || (r.kind === 'step' && !resourceStep)) return null;
  const condition = rule.condition ? conditionIn(rule.condition, refs, departments) : null;
  if (rule.condition && !condition) return null;
  return [
    s.kind, subjectUser ?? null, s.kind === 'role' ? s.roleCode : null, subjectSite, subjectDept,
    rule.action, r.kind, resourceSite, resourceDept, resourceType ?? null, resourceStep,
    r.name, counterpart, condition ? JSON.stringify(condition) : null,
    rule.effect, rule.hardDeny, rule.priority, rule.expiresAt, rule.note,
  ];
}

function conditionIn(
  condition: Condition,
  refs: TravelRefs,
  departments: Map<string, string>,
): Condition | null {
  return mapCondition(condition, (fact, value) => {
    const kind = ID_FACTS[fact];
    if (!kind) return value;
    if (typeof value !== 'string') return null;
    switch (kind) {
      case 'user': return refs.userIdByEmail.get(value.toLowerCase()) ?? null;
      case 'site': return realSiteId(refs, value);
      case 'type': return refs.typeIdByCode.get(value) ?? null;
      case 'department': {
        const siteCode = value.split('/')[0]!;
        return refs.demoSiteCodes.has(siteCode) ? null : (departments.get(value) ?? null);
      }
    }
  });
}
