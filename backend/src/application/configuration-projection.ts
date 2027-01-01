import type pg from 'pg';
import { GLOBAL_SITE } from '../shared/constants.js';
import type { ConfigSnapshot } from '../domain/privilege-change/classify.js';
import { readManualAccessRules } from './configuration-access-rules.js';

/** The privilege projection of the installation, plus department/cycle for base hashing. */
export type ConfigProjection = ConfigSnapshot & {
  accounts: readonly (ConfigSnapshot['accounts'][number] & {
    department: { siteCode: string; nameEn: string } | null;
  })[];
  documentTypes: readonly (ConfigSnapshot['documentTypes'][number] & { cycleCode: string })[];
};

/** The privilege projection of the installation as it stands, deterministically ordered. */
export async function configProjection(tx: pg.PoolClient): Promise<ConfigProjection> {
  const accounts = await tx.query(
    `SELECT u.email, dep.name_en AS dept_name, ds.code AS dept_site,
            COALESCE((SELECT array_agg(r.code ORDER BY r.code) FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id), '{}') AS role_codes,
            COALESCE((SELECT array_agg(s.code ORDER BY s.code) FROM user_sites us JOIN sites s ON s.id = us.site_id WHERE us.user_id = u.id), '{}') AS site_codes,
            COALESCE((SELECT array_agg(t.code ORDER BY t.code) FROM user_type_grants g JOIN document_types t ON t.id = g.doc_type_id WHERE g.user_id = u.id), '{}') AS type_codes
       FROM users u
       LEFT JOIN departments dep ON dep.id = u.department_id
       LEFT JOIN sites ds ON ds.id = dep.site_id
      WHERE u.status <> 'deleted'
      ORDER BY lower(u.email)`,
  );
  const caps = await tx.query(
    `SELECT u.email, c.capability, c.effect, c.site_id, c.expires_at, s.code AS site_code,
            dep.name_en AS dept_name, ds.code AS dept_site
       FROM user_capabilities c
       JOIN users u ON u.id = c.user_id AND u.status <> 'deleted'
       LEFT JOIN sites s ON s.id = c.site_id
       LEFT JOIN departments dep ON dep.id = c.department_id
       LEFT JOIN sites ds ON ds.id = dep.site_id
      ORDER BY lower(u.email), c.capability, s.code, dep.name_en`,
  );
  const capsByEmail = new Map<string, ConfigSnapshot['accounts'][number]['capabilities'][number][]>();
  for (const x of caps.rows) {
    const list = capsByEmail.get(x.email as string) ?? [];
    list.push({
      capability: x.capability as string, effect: x.effect as 'allow' | 'deny',
      siteCode: x.site_id === GLOBAL_SITE ? null : ((x.site_code as string | null) ?? null),
      department: x.dept_name ? { siteCode: x.dept_site as string, nameEn: x.dept_name as string } : null,
      expiresAt: x.expires_at ? (x.expires_at as Date).toISOString() : null,
    });
    capsByEmail.set(x.email as string, list);
  }
  const types = await tx.query(
    `SELECT t.code, t.enabled, t.creator_roles, t.allow_self_payment, w.code AS cycle_code
       FROM document_types t JOIN workflows w ON w.id = t.workflow_id ORDER BY t.code`,
  );
  const steps = await tx.query(
    `SELECT w.code AS cycle_code, ws.step_no, ws.role_code, u.email AS assignee_email
       FROM workflow_steps ws JOIN workflows w ON w.id = ws.workflow_id
       LEFT JOIN users u ON u.id = ws.assignee_user_id
      ORDER BY w.code, ws.step_no`,
  );
  const stepsByCycle = new Map<string, { stepNo: number; roleCode: string | null; assigneeEmail: string | null }[]>();
  for (const x of steps.rows) {
    const list = stepsByCycle.get(x.cycle_code as string) ?? [];
    list.push({ stepNo: x.step_no as number, roleCode: (x.role_code as string | null) ?? null, assigneeEmail: (x.assignee_email as string | null) ?? null });
    stepsByCycle.set(x.cycle_code as string, list);
  }
  const factories = await tx.query('SELECT code, active FROM sites ORDER BY code');
  const departments = await tx.query(
    `SELECT s.code AS site_code, d.name_en, lower(m.email) AS manager_email
       FROM departments d JOIN sites s ON s.id = d.site_id
       LEFT JOIN users m ON m.id = d.manager_user_id AND m.status <> 'deleted'
      WHERE NOT s.is_demo ORDER BY s.code, d.name_en`,
  );
  const roles = await tx.query(
    `SELECT r.code, r.active, r.all_sites, r.site_wide_view, r.top_approver, r.admin_grant_only,
            r.signup_offered, r.is_default, r.claim_scope,
            COALESCE((SELECT array_agg(rc.capability ORDER BY rc.capability)
                        FROM role_capabilities rc WHERE rc.role_code = r.code), '{}') AS capabilities
       FROM roles r ORDER BY r.code`,
  );
  const paperPermissions = await tx.query(
    `SELECT lower(u.email) AS email, p.permission, s.code AS site_code, c.code AS counterpart_site_code
       FROM paper_permissions p
       JOIN users u ON u.id = p.user_id AND u.status <> 'deleted'
       JOIN sites s ON s.id = p.site_id
       LEFT JOIN sites c ON c.id = p.counterpart_site_id
      ORDER BY lower(u.email), p.permission, s.code, c.code`,
  );
  const delegations = await tx.query(
    `SELECT lower(a.email) AS delegator_email, lower(b.email) AS delegate_email,
            d.starts_at, d.ends_at,
            CASE WHEN d.doc_type_ids IS NULL THEN NULL
                 ELSE (SELECT array_agg(t.code ORDER BY t.code) FROM document_types t
                        WHERE t.id = ANY(d.doc_type_ids)) END AS type_codes
       FROM delegations d
       JOIN users a ON a.id = d.delegator_id AND a.status <> 'deleted'
       JOIN users b ON b.id = d.delegate_id AND b.status <> 'deleted'
      WHERE d.origin = 'manual' AND d.document_id IS NULL
        AND d.accepted_at IS NOT NULL AND d.declined_at IS NULL
        AND (d.doc_type_ids IS NULL OR (SELECT count(*) FROM document_types t
              WHERE t.id = ANY(d.doc_type_ids)) = cardinality(d.doc_type_ids))
      ORDER BY lower(a.email), lower(b.email), d.starts_at, d.ends_at`,
  );
  return {
    delegations: delegations.rows.map((x) => ({
      delegatorEmail: x.delegator_email as string, delegateEmail: x.delegate_email as string,
      startsAt: (x.starts_at as Date).toISOString(), endsAt: (x.ends_at as Date).toISOString(),
      typeCodes: (x.type_codes as string[] | null) ?? null,
    })),
    accessRules: await readManualAccessRules(tx, false),
    paperPermissions: paperPermissions.rows.map((x) => ({
      email: x.email as string, permission: x.permission as string,
      siteCode: x.site_code as string, counterpartSiteCode: (x.counterpart_site_code as string | null) ?? null,
    })),
    accounts: accounts.rows.map((x) => ({
      email: x.email as string, roleCodes: x.role_codes as string[], siteCodes: x.site_codes as string[],
      typeCodes: x.type_codes as string[],
      department: x.dept_name ? { siteCode: x.dept_site as string, nameEn: x.dept_name as string } : null,
      capabilities: capsByEmail.get(x.email as string) ?? [],
    })),
    documentTypes: types.rows.map((x) => ({
      code: x.code as string, enabled: x.enabled as boolean, allowSelfPayment: x.allow_self_payment as boolean,
      creatorRoles: [...((x.creator_roles as string[]) ?? [])].sort(), cycleCode: x.cycle_code as string,
    })),
    cycles: [...stepsByCycle.entries()].map(([code, cycleSteps]) => ({ code, steps: cycleSteps })),
    factories: factories.rows.map((x) => ({ code: x.code as string, active: x.active as boolean })),
    departments: departments.rows.map((x) => ({
      siteCode: x.site_code as string, nameEn: x.name_en as string,
      managerEmail: (x.manager_email as string | null) ?? null,
    })),
    roles: roles.rows.map((x) => ({
      code: x.code as string, active: x.active as boolean, allSites: x.all_sites as boolean,
      siteWideView: x.site_wide_view as boolean, topApprover: x.top_approver as boolean,
      adminGrantOnly: x.admin_grant_only as boolean, signupOffered: x.signup_offered as boolean,
      isDefault: x.is_default as boolean,
      claimScope: x.claim_scope as 'none' | 'global' | 'factory' | 'department',
      capabilities: (x.capabilities as string[]) ?? [],
    })),
  };
}

