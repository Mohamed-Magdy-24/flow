import type pg from 'pg';
import type { ConfigAccessRule, ConfigRuleResource, ConfigRuleSubject } from '../domain/configuration-file.js';
import type { Condition } from '../domain/rules/condition.js';

/**
 * The manual access rules (#59), so a copied installation keeps the rules
 * a person wrote on the rules screen. Generated rules never travel: they
 * are rewritten from the accounts, roles, paper rights and stages the
 * file already carries. A rule about one named paper never travels — the
 * file carries no documents — and neither does a rule touching the demo
 * tenant, one that has expired, or one whose condition names something
 * by an id that has no natural key here. Everything else is named by
 * email, code, department (factory and name) or stage (cycle and step),
 * inside the condition too.
 */
export async function exportAccessRules(pool: pg.Pool): Promise<ConfigAccessRule[]> {
  return readManualAccessRules(pool, true);
}

/** Every readable manual rule in file shape; the privilege projection reads the same shape. */
export async function readManualAccessRules(
  db: pg.Pool | pg.PoolClient,
  liveOnly: boolean,
): Promise<ConfigAccessRule[]> {
  const [rules, users, sites, departments, types, steps] = await Promise.all([
    db.query(
      `SELECT r.code, r.subject_kind, su.email AS subject_email, r.subject_role_code,
              ss.code AS subject_site_code, sd.name_en AS subject_dept_name, sds.code AS subject_dept_site,
              r.action, r.resource_kind, rs.code AS resource_site_code,
              rd.name_en AS resource_dept_name, rds.code AS resource_dept_site,
              rt.code AS resource_type_code, r.resource_step_id, r.resource_name,
              rc.code AS resource_counterpart_code, r.condition, r.effect, r.hard_deny,
              r.priority, r.expires_at, r.note,
              COALESCE(ss.is_demo, false) OR COALESCE(sds.is_demo, false) OR
              COALESCE(rs.is_demo, false) OR COALESCE(rds.is_demo, false) OR
              COALESCE(rc.is_demo, false) AS touches_demo
         FROM access_rules r
         LEFT JOIN users su ON su.id = r.subject_user_id AND su.status <> 'deleted'
         LEFT JOIN sites ss ON ss.id = r.subject_site_id
         LEFT JOIN departments sd ON sd.id = r.subject_department_id
         LEFT JOIN sites sds ON sds.id = sd.site_id
         LEFT JOIN sites rs ON rs.id = r.resource_site_id
         LEFT JOIN departments rd ON rd.id = r.resource_department_id
         LEFT JOIN sites rds ON rds.id = rd.site_id
         LEFT JOIN document_types rt ON rt.id = r.resource_document_type_id
         LEFT JOIN sites rc ON rc.id = r.resource_counterpart_site_id
        WHERE r.origin = 'manual' AND r.resource_kind <> 'paper'
          ${liveOnly ? 'AND (r.expires_at IS NULL OR r.expires_at > now())' : ''}
        ORDER BY r.code`,
    ),
    db.query('SELECT id, lower(email) AS email FROM users'),
    db.query('SELECT id, code, is_demo FROM sites'),
    db.query('SELECT d.id, d.name_en, s.code AS site_code, s.is_demo FROM departments d JOIN sites s ON s.id = d.site_id'),
    db.query('SELECT id, code FROM document_types'),
    db.query('SELECT ws.id, ws.step_no, w.code AS cycle_code FROM workflow_steps ws JOIN workflows w ON w.id = ws.workflow_id'),
  ]);
  const natural = {
    user: new Map(users.rows.map((x) => [x.id as string, x.email as string])),
    site: new Map(sites.rows.filter((x) => !x.is_demo).map((x) => [x.id as string, x.code as string])),
    department: new Map(departments.rows.filter((x) => !x.is_demo)
      .map((x) => [x.id as string, `${x.site_code as string}/${x.name_en as string}`])),
    type: new Map(types.rows.map((x) => [x.id as string, x.code as string])),
  };
  const stepById = new Map(steps.rows.map((x) => [x.id as string, x]));
  const out: ConfigAccessRule[] = [];
  for (const x of rules.rows) {
    if (liveOnly && x.touches_demo) continue;
    const subject = subjectOut(x);
    const resource = resourceOut(x, stepById);
    if (!subject || !resource) continue;
    const condition = x.condition ? conditionOut(x.condition as Condition, natural) : null;
    if (x.condition && !condition) continue;
    out.push({
      code: x.code as string, subject, action: x.action as string, resource, condition,
      effect: x.effect as ConfigAccessRule['effect'], hardDeny: x.hard_deny as boolean,
      priority: x.priority as number,
      expiresAt: x.expires_at ? (x.expires_at as Date).toISOString() : null,
      note: (x.note as string | null) ?? null,
    });
  }
  return out;
}

type Row = { [key: string]: unknown };
const deptRef = (site: unknown, name: unknown): { siteCode: string; nameEn: string } | null =>
  site && name ? { siteCode: site as string, nameEn: name as string } : null;

function subjectOut(x: Row): ConfigRuleSubject | null {
  const base = { email: null, roleCode: null, department: null, siteCode: null };
  switch (x.subject_kind) {
    case 'person': return x.subject_email ? { ...base, kind: 'person', email: (x.subject_email as string).toLowerCase() } : null;
    case 'role': return { ...base, kind: 'role', roleCode: x.subject_role_code as string };
    case 'department': {
      const department = deptRef(x.subject_dept_site, x.subject_dept_name);
      return department ? { ...base, kind: 'department', department } : null;
    }
    case 'factory': return { ...base, kind: 'factory', siteCode: x.subject_site_code as string };
    default: return { ...base, kind: 'everyone' };
  }
}

function resourceOut(x: Row, stepById: Map<string, Row>): ConfigRuleResource | null {
  const base = {
    siteCode: null, department: null, typeCode: null, cycleCode: null,
    stepNo: null, name: null, counterpartSiteCode: null,
  };
  switch (x.resource_kind) {
    case 'factory': return { ...base, kind: 'factory', siteCode: x.resource_site_code as string };
    case 'department': {
      const department = deptRef(x.resource_dept_site, x.resource_dept_name);
      return department ? { ...base, kind: 'department', department } : null;
    }
    case 'documentType': return { ...base, kind: 'documentType', typeCode: x.resource_type_code as string };
    case 'step': {
      const step = stepById.get(x.resource_step_id as string);
      if (!step) return null;
      // A changed cycle is versioned `code@fingerprint`; the file names the cycle itself.
      return { ...base, kind: 'step', cycleCode: (step.cycle_code as string).split('@')[0]!, stepNo: step.step_no as number };
    }
    case 'field':
    case 'report':
    case 'screen':
      return { ...base, kind: x.resource_kind, name: x.resource_name as string };
    case 'route':
      return { ...base, kind: 'route', siteCode: x.resource_site_code as string, counterpartSiteCode: x.resource_counterpart_code as string };
    default:
      return { ...base, kind: x.resource_kind as ConfigRuleResource['kind'] };
  }
}

/** Condition facts whose value is an id in the table and a natural key in the file. */
export const ID_FACTS: { [fact: string]: 'user' | 'site' | 'department' | 'type' } = {
  'paper.type': 'type', 'paper.factory': 'site', 'paper.department': 'department',
  'paper.creator': 'user', 'person.id': 'user', 'person.department': 'department',
  'person.factory': 'site',
};

type NaturalMaps = { [K in 'user' | 'site' | 'department' | 'type']: Map<string, string> };

export function mapCondition(
  condition: Condition,
  leaf: (fact: string, value: string | number) => string | number | null,
): Condition | null {
  if ('all' in condition || 'any' in condition) {
    const key = 'all' in condition ? 'all' : 'any';
    const parts: Condition[] = [];
    for (const part of 'all' in condition ? condition.all : condition.any) {
      const mapped = mapCondition(part, leaf);
      if (!mapped) return null;
      parts.push(mapped);
    }
    return key === 'all' ? { all: parts } : { any: parts };
  }
  if (condition.value === undefined) return condition;
  const values = Array.isArray(condition.value) ? condition.value : [condition.value];
  const mapped: (string | number)[] = [];
  for (const value of values) {
    const next = leaf(condition.fact, value);
    if (next === null) return null;
    mapped.push(next);
  }
  return { ...condition, value: Array.isArray(condition.value) ? mapped : mapped[0]! };
}

const conditionOut = (condition: Condition, natural: NaturalMaps): Condition | null =>
  mapCondition(condition, (fact, value) => {
    const kind = ID_FACTS[fact];
    if (!kind) return value;
    return typeof value === 'string' ? (natural[kind].get(value) ?? null) : null;
  });

