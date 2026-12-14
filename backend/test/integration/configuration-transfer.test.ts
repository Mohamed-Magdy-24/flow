import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

interface Counts {
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
}

interface ImportReport {
  transferId: string;
  dryRun: boolean;
  checksum: string;
  counts: Record<string, Counts>;
  changes: { entity: string; key: string; action: string; detail?: Record<string, unknown> }[];
  warnings: string[];
  accountsNeedingPassword: string[];
}

interface ConfigFile {
  format: string;
  version: number;
  exportedAt: string;
  factories: { code: string; nameEn: string; nameAr: string; address: string | null; active: boolean }[];
  departments: { siteCode: string; nameEn: string; nameAr: string }[];
  cycles: { code: string; name: string; terminalState: string; steps: { stepNo: number; roleCode: string; resolver: string; actionKind: string; returnTo: string; requiresSignature: boolean }[] }[];
  documentTypes: {
    code: string;
    nameEn: string;
    nameAr: string;
    numberingPrefix: string;
    cycleCode: string;
    enabled: boolean;
    creatorRoles: string[];
    minAttachments: number;
    requiresSignature: boolean;
    allowSelfPayment: boolean;
    approvalFields?: string[];
    formSchema: { amountRequired: boolean; fields: { key: string; type: string; required: boolean; labelKey: string; labelEn?: string; labelAr?: string }[] };
    statuses: { code: string; kind: string; stepNo: number | null; nameEn: string | null; nameAr: string | null; seq: number }[];
  }[];
  accounts: {
    email: string;
    fullName: string;
    locale: string;
    department: { siteCode: string; nameEn: string } | null;
    siteCodes: string[];
    roleCodes: string[];
    typeCodes: string[];
    capabilities: { capability: string; effect: string; siteCode: string | null; department: { siteCode: string; nameEn: string } | null; expiresAt: string | null }[];
  }[];
  budgets: { siteCode: string; departmentNameEn: string; typeCode: string; fiscalYear: number; allocated: number; currency: string }[];
}

const STATUS_KINDS: Record<string, string> = {
  DRAFT: 'draft',
  RETURNED: 'returned',
  RETURNED_TO_ADMIN: 'returned_to_admin',
  AT_PURCHASING: 'at_purchasing',
  APPROVED: 'approved',
  PAID: 'paid',
  CANCELLED: 'cancelled',
};

/** The status list a cycle of this many stages produces, as the export writes it. */
function statusListFor(steps: number): ConfigFile['documentTypes'][number]['statuses'] {
  const list: ConfigFile['documentTypes'][number]['statuses'] = [{ code: 'DRAFT', kind: 'draft', stepNo: null, nameEn: null, nameAr: null, seq: 1 }];
  for (let step = 1; step <= steps; step += 1) list.push({ code: `STAGE_${step}`, kind: 'stage', stepNo: step, nameEn: null, nameAr: null, seq: step + 1 });
  for (const code of ['RETURNED', 'RETURNED_TO_ADMIN', 'AT_PURCHASING', 'APPROVED', 'PAID', 'CANCELLED']) {
    list.push({ code, kind: STATUS_KINDS[code]!, stepNo: null, nameEn: null, nameAr: null, seq: list.length + 1 });
  }
  return list;
}

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'cfo', 'gm', 'finance', 'deptmanager', 'factorymanager']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function exportConfiguration(): Promise<ConfigFile> {
  const r = await h.call('GET', '/configuration/export', { token: tokens.cfo!, raw: true });
  expect(r.status).toBe(200);
  return JSON.parse((r.body as Buffer).toString('utf8')) as ConfigFile;
}

async function importFile(file: unknown, dryRun = false, token = tokens.cfo!): Promise<{ status: number; body: ImportReport }> {
  return h.call('POST', '/configuration/import', { token, body: { file, dryRun } }) as unknown as { status: number; body: ImportReport };
}

const count = async (sql: string, params: unknown[] = []): Promise<number> => Number((await h.pool.query(sql, params)).rows[0].n);

interface Totals {
  sites: number;
  departments: number;
  types: number;
  workflows: number;
  users: number;
  typeGrants: number;
  userSites: number;
  budgets: number;
}

const totals = async (): Promise<Totals> => ({
  sites: await count('SELECT count(*)::int AS n FROM sites'),
  departments: await count('SELECT count(*)::int AS n FROM departments'),
  types: await count('SELECT count(*)::int AS n FROM document_types'),
  workflows: await count('SELECT count(*)::int AS n FROM workflows'),
  users: await count('SELECT count(*)::int AS n FROM users'),
  typeGrants: await count('SELECT count(*)::int AS n FROM user_type_grants'),
  userSites: await count('SELECT count(*)::int AS n FROM user_sites'),
  budgets: await count('SELECT count(*)::int AS n FROM department_budgets'),
});

describe('configuration export and import', () => {
  it('writes the whole configuration as one file with no ids, no passwords and no documents', async () => {
    const file = await exportConfiguration();
    expect(file.format).toBe('flow.configuration');
    expect(file.version).toBe(1);
    expect(file.factories.map((f) => f.code).sort()).toEqual(['BNF', 'RNF']);
    expect(file.documentTypes.map((t) => t.code).sort()).toEqual(['CDV', 'PCV', 'PR']);
    expect(file.accounts.length).toBeGreaterThan(0);
    // A document type carries its own fields and status list, and names its cycle rather than copying it.
    const pr = file.documentTypes.find((t) => t.code === 'PR')!;
    expect(pr.cycleCode).toBeTruthy();
    expect(pr.statuses.length).toBeGreaterThan(0);
    expect(file.cycles.some((c) => c.code === pr.cycleCode)).toBe(true);
    // No account carries anything that would let someone sign in.
    expect(JSON.stringify(file)).not.toMatch(/password_hash|passwordHash|accessToken|refresh/i);
  });

  it('reads the file it wrote back without duplicating or losing anything', async () => {
    const file = await exportConfiguration();
    const before = await totals();

    const preview = await importFile(file, true);
    expect(preview.status).toBe(200);
    for (const entity of ['factory', 'department', 'cycle', 'document_type', 'account', 'access', 'budget']) {
      expect(preview.body.counts[entity]).toEqual({ created: 0, updated: 0, unchanged: preview.body.counts[entity]!.unchanged, skipped: 0 });
    }

    const applied = await importFile(file);
    expect(applied.status).toBe(200);
    expect(applied.body.dryRun).toBe(false);
    expect(applied.body.counts.document_type!.created).toBe(0);
    expect(applied.body.counts.document_type!.updated).toBe(0);
    expect(applied.body.counts.account!.created).toBe(0);
    expect(applied.body.counts.factory!.unchanged).toBe(2);

    const after = await totals();
    expect(after).toEqual(before);

    const history = await h.call('GET', '/configuration/transfers', { token: tokens.cfo! });
    const items = (history.body as { items: { kind: string; status: string; checksum: string }[] }).items;
    expect(items.some((x) => x.kind === 'export')).toBe(true);
    expect(items.some((x) => x.kind === 'import' && x.status === 'applied')).toBe(true);
    // A dry run that would change nothing leaves no row behind: it is not a transfer.
    expect(items.some((x) => x.status === 'preview')).toBe(false);
    expect(preview.body.transferId).toBeNull();
    expect(items.every((x) => /^[0-9a-f]{64}$/.test(x.checksum))).toBe(true);
  });

  it('creates what a file brings in, previews it first, and leaves what the file does not mention alone', async () => {
    const file = await exportConfiguration();
    const next: ConfigFile = structuredClone(file);
    next.factories.push({ code: 'ALX', nameEn: 'Alexandria plant', nameAr: 'مصنع الإسكندرية', address: 'Alexandria', active: true });
    next.departments.push({ siteCode: 'ALX', nameEn: 'Logistics', nameAr: 'اللوجستيات' });
    next.cycles.push({
      code: 'LOG_3',
      name: 'Logistics approvals',
      terminalState: 'APPROVED',
      steps: [
        { stepNo: 1, roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve', returnTo: 'creator', requiresSignature: false },
        { stepNo: 2, roleCode: 'factory_manager', resolver: 'creator_factory_manager', actionKind: 'approve', returnTo: 'creator', requiresSignature: false },
        { stepNo: 3, roleCode: 'cfo', resolver: 'fixed_role', actionKind: 'approve', returnTo: 'creator', requiresSignature: true },
      ],
    });
    next.documentTypes.push({
      code: 'TRQ',
      nameEn: 'Transport request',
      nameAr: 'طلب نقل',
      numberingPrefix: 'TRQ',
      cycleCode: 'LOG_3',
      enabled: true,
      creatorRoles: ['standard_user'],
      minAttachments: 0,
      requiresSignature: false,
      allowSelfPayment: false,
      formSchema: { amountRequired: true, fields: [{ key: 'route', type: 'text', required: true, labelKey: 'route', labelEn: 'Route', labelAr: 'المسار' }] },
      statuses: statusListFor(3),
    });
    next.accounts.push({
      email: 'new.user@flow.local',
      fullName: 'New User',
      locale: 'ar',
      department: { siteCode: 'ALX', nameEn: 'Logistics' },
      siteCodes: ['ALX'],
      roleCodes: ['standard_user'],
      typeCodes: ['TRQ'],
      // A real per-person grant. Creating a document cannot be granted without naming its type, so a
      // wildcard create belongs to no file this importer will accept.
      capabilities: [{ capability: 'documents.editAfterSubmit', effect: 'allow', siteCode: null, department: null, expiresAt: null }],
    });
    next.budgets.push({ siteCode: 'ALX', departmentNameEn: 'Logistics', typeCode: 'TRQ', fiscalYear: 2026, allocated: 50000, currency: 'EGP' });

    const before = await totals();
    const preview = await importFile(next, true);
    expect(preview.status).toBe(200);
    expect(preview.body.counts.factory!.created).toBe(1);
    expect(preview.body.counts.department!.created).toBe(1);
    expect(preview.body.counts.cycle!.created).toBe(1);
    expect(preview.body.counts.document_type!.created).toBe(1);
    expect(preview.body.counts.account!.created).toBe(1);
    expect(preview.body.counts.budget!.created).toBe(1);
    expect(preview.body.accountsNeedingPassword).toEqual(['new.user@flow.local']);
    // A dry run that would change something is worth remembering, so the history can show it later.
    expect(preview.body.transferId).toEqual(expect.any(String));
    // A dry run writes nothing at all.
    expect(await totals()).toEqual(before);

    const applied = await importFile(next);
    expect(applied.status).toBe(200);
    expect(applied.body.counts.factory!.created).toBe(1);
    expect(applied.body.counts.access!.created).toBeGreaterThanOrEqual(3);
    expect(applied.body.counts.budget!.created).toBe(1);

    const after = await totals();
    expect(after.sites).toBe(before.sites + 1);
    expect(after.departments).toBe(before.departments + 1);
    expect(after.types).toBe(before.types + 1);
    expect(after.users).toBe(before.users + 1);
    expect(after.budgets).toBe(before.budgets + 1);

    const created = (await h.pool.query(`SELECT id, status, locale FROM users WHERE lower(email) = 'new.user@flow.local'`)).rows[0];
    // No password travels in a file, so the account is created disabled until an administrator sets one.
    expect(created.status).toBe('disabled');
    expect(created.locale).toBe('ar');
    const trq = (await h.pool.query(`SELECT id, enabled FROM document_types WHERE code = 'TRQ'`)).rows[0];
    expect(trq.enabled).toBe(true);
    expect(await count('SELECT count(*)::int AS n FROM document_type_statuses WHERE doc_type_id = $1', [trq.id])).toBe(10);
    expect(await count('SELECT count(*)::int AS n FROM user_type_grants WHERE user_id = $1', [created.id])).toBe(1);
    expect(await count('SELECT count(*)::int AS n FROM user_capabilities WHERE user_id = $1', [created.id])).toBe(1);
    const budget = (await h.pool.query(`SELECT allocated FROM department_budgets WHERE doc_type_id = $1 AND fiscal_year = 2026`, [trq.id])).rows[0];
    expect(Number(budget.allocated)).toBe(50000);

    // Reading the same file again changes nothing and adds nothing.
    const again = await importFile(next);
    expect(again.status).toBe(200);
    expect(again.body.counts.factory!.created).toBe(0);
    expect(again.body.counts.account!.created).toBe(0);
    expect(again.body.counts.document_type!.created).toBe(0);
    expect(again.body.counts.budget!.created).toBe(0);
    expect(again.body.counts.budget!.unchanged).toBe(1);
    expect(await totals()).toEqual(after);

    // Everything the file did not mention is still exactly as it was.
    expect(await count(`SELECT count(*)::int AS n FROM document_types WHERE code = 'PR'`)).toBe(1);
    expect(await count(`SELECT count(*)::int AS n FROM users WHERE lower(email) = 'employee@flow.test'`)).toBe(1);
  });

  it('makes a new cycle version when a cycle changed, so the papers already in review keep the cycle they started with', async () => {
    const draft = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'Paper in review during the import', amount: '250', currency: 'EGP', payload: { description: 'Bearing', requiredBy: '2026-12-30' } },
    });
    const documentId = (draft.body as { id: string }).id;
    const version = (draft.body as { version: number }).version;
    expect((await h.call('POST', `/documents/${documentId}/submit`, { token: tokens.employee!, body: { version } })).status).toBe(204);
    const workflowBefore = (await h.pool.query('SELECT workflow_id FROM documents WHERE id = $1', [documentId])).rows[0].workflow_id as string;

    const file = await exportConfiguration();
    const next: ConfigFile = structuredClone(file);
    const prCycle = next.cycles.find((c) => c.code === next.documentTypes.find((t) => t.code === 'PR')!.cycleCode)!;
    const before = prCycle.steps.length;
    prCycle.steps.push({ stepNo: before + 1, roleCode: 'cfo', resolver: 'fixed_role', actionKind: 'approve', returnTo: 'creator', requiresSignature: false });
    const prType = next.documentTypes.find((t) => t.code === 'PR')!;
    prType.statuses = statusListFor(before + 1);

    const applied = await importFile(next);
    expect(applied.status).toBe(200);
    expect(applied.body.counts.cycle!.created).toBe(1);
    const change = applied.body.changes.find((c) => c.entity === 'cycle' && c.action === 'created');
    expect(change?.detail).toMatchObject({ newVersionOf: prCycle.code });
    expect(applied.body.counts.document_type!.updated).toBe(1);
    const typeChange = applied.body.changes.find((c) => c.entity === 'document_type' && c.key === 'PR')!;
    expect(typeChange.detail).toMatchObject({ fields: expect.arrayContaining(['cycle', 'statuses']) });

    const workflowAfter = (await h.pool.query('SELECT workflow_id FROM documents WHERE id = $1', [documentId])).rows[0].workflow_id as string;
    expect(workflowAfter).toBe(workflowBefore);
    // The type now points at the new version, and the paper in review still walks its own two steps.
    const typeWorkflow = (await h.pool.query(`SELECT workflow_id FROM document_types WHERE code = 'PR'`)).rows[0].workflow_id as string;
    expect(typeWorkflow).not.toBe(workflowBefore);
    const steps = (await h.pool.query('SELECT count(*)::int AS n FROM workflow_steps WHERE workflow_id = $1', [workflowBefore])).rows[0].n;
    expect(steps).toBe(before);

    const again = await importFile(next);
    expect(again.body.counts.cycle!.created).toBe(0);
    expect(again.body.counts.cycle!.unchanged).toBeGreaterThanOrEqual(1);
  });

  it('skips a top approval role it may not grant and says so, instead of failing the whole file', async () => {
    const file = await exportConfiguration();
    const next: ConfigFile = structuredClone(file);
    next.accounts.push({
      email: 'second.cfo@flow.local',
      fullName: 'Second CFO',
      locale: 'en',
      department: null,
      siteCodes: [],
      roleCodes: ['standard_user', 'cfo'],
      typeCodes: [],
      // A real per-person grant. Creating a document cannot be granted without naming its type, so a
      // wildcard create belongs to no file this importer will accept.
      capabilities: [{ capability: 'documents.editAfterSubmit', effect: 'allow', siteCode: null, department: null, expiresAt: null }],
    });
    const applied = await importFile(next);
    expect(applied.status).toBe(200);
    expect(applied.body.warnings.some((w) => w.includes('top approval role'))).toBe(true);
    const user = (await h.pool.query(`SELECT id FROM users WHERE lower(email) = 'second.cfo@flow.local'`)).rows[0];
    const roles = (await h.pool.query('SELECT r.code FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1', [user.id])).rows.map((x) => x.code);
    expect(roles).toContain('standard_user');
    expect(roles).not.toContain('cfo');
  });

  it('refuses a file that is not a Flow configuration, and refuses a caller without the capability', async () => {
    const bad = await importFile({ format: 'something.else', version: 1 });
    expect(bad.status).toBe(422);
    expect((bad.body as unknown as { error: { fields: { file: string } } }).error.fields.file).toBe('invalid');

    expect((await h.call('GET', '/configuration/export', { token: tokens.employee! })).status).toBe(403);
    expect((await importFile(await exportConfiguration(), false, tokens.employee!)).status).toBe(403);
    expect((await h.call('GET', '/configuration/transfers', { token: tokens.finance! })).status).toBe(403);
  });
});


it('round-trips a type’s approval fields and preserves them when an older file omits them', async () => {
  const original = await exportConfiguration();
  const edited = structuredClone(original);
  const type = edited.documentTypes.find((item) => item.code === 'CDV')!;
  expect(type.approvalFields).toEqual(['amount', 'currency', 'summary']);
  type.approvalFields = ['purpose'];
  const imported = await importFile(edited);
  expect(imported.status, JSON.stringify(imported.body)).toBe(200);
  expect((await exportConfiguration()).documentTypes.find((item) => item.code === 'CDV')?.approvalFields).toEqual(['purpose']);
  delete type.approvalFields;
  const legacy = await importFile(edited);
  expect(legacy.status, JSON.stringify(legacy.body)).toBe(200);
  expect((await exportConfiguration()).documentTypes.find((item) => item.code === 'CDV')?.approvalFields).toEqual(['purpose']);
});
