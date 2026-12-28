import { afterAll, beforeAll, expect } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

export interface Counts {
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
}

export interface ImportReport {
  status?: string;
  transferId: string;
  dryRun: boolean;
  checksum: string;
  counts: Record<string, Counts>;
  changes: { entity: string; key: string; action: string; detail?: Record<string, unknown> }[];
  warnings: string[];
  accountsNeedingPassword: string[];
}

export interface ConfigFile {
  format: string;
  version: number;
  exportedAt: string;
  factories: { code: string; nameEn: string; nameAr: string; address: string | null; active: boolean }[];
  departments: { siteCode: string; nameEn: string; nameAr: string; managerEmail?: string | null }[];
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
  etaTaxCodes?: { siteCode: string; code: string; subtype: string; nameEn: string; nameAr: string; rate: number; active: boolean }[];
  paperPermissions?: { email: string; permission: string; siteCode: string; counterpartSiteCode: string | null }[];
  delegations?: { delegatorEmail: string; delegateEmail: string; startsAt: string; endsAt: string; typeCodes: string[] | null }[];
  accessRules?: {
    code: string;
    subject: { kind: string; email: string | null; roleCode: string | null; department: { siteCode: string; nameEn: string } | null; siteCode: string | null };
    action: string;
    resource: { kind: string; siteCode: string | null; department: { siteCode: string; nameEn: string } | null; typeCode: string | null; cycleCode: string | null; stepNo: number | null; name: string | null; counterpartSiteCode: string | null };
    condition: unknown; effect: string; hardDeny: boolean; priority: number; expiresAt: string | null; note: string | null;
  }[];
  recurringPapers?: { ownerEmail: string; typeCode: string; siteCode: string; summary: string; amount: string | null; currency: string | null; payload: Record<string, unknown>; cadence: string; active: boolean; nextRunAt: string }[];
  savedFilters?: { ownerEmail: string; name: string; params: Record<string, unknown>; shares: { subjectKind: string; email: string | null; roleCode: string | null; siteCode: string | null }[] }[];
  outboundDestinations?: { scheme: string; host: string; port: number; basePath: string; allowPrivate: boolean; purpose: string }[];
  sodRules?: { action: string; creatorRole: string; approverRole: string; enabled: boolean }[];
  notificationPrefs?: { email: string; enabled: boolean; startMinute: number; endMinute: number; timeZone: string; digestMinutes: number }[];
  notificationMutes?: { email: string; event: string }[];
  roles?: {
    code: string; nameEn: string; nameAr: string; active: boolean; allSites: boolean;
    siteWideView: boolean; topApprover: boolean; adminGrantOnly: boolean; signupOffered: boolean;
    isDefault: boolean; claimScope: string; sortOrder: number; capabilities: string[];
  }[];
}

export const STATUS_KINDS: Record<string, string> = {
  DRAFT: 'draft',
  RETURNED: 'returned',
  RETURNED_TO_ADMIN: 'returned_to_admin',
  AT_PURCHASING: 'at_purchasing',
  APPROVED: 'approved',
  PAID: 'paid',
  CANCELLED: 'cancelled',
};

export function statusListFor(steps: number): ConfigFile['documentTypes'][number]['statuses'] {
  const list: ConfigFile['documentTypes'][number]['statuses'] = [{ code: 'DRAFT', kind: 'draft', stepNo: null, nameEn: null, nameAr: null, seq: 1 }];
  for (let step = 1; step <= steps; step += 1) list.push({ code: `STAGE_${step}`, kind: 'stage', stepNo: step, nameEn: null, nameAr: null, seq: step + 1 });
  for (const code of ['RETURNED', 'RETURNED_TO_ADMIN', 'AT_PURCHASING', 'APPROVED', 'PAID', 'CANCELLED']) {
    list.push({ code, kind: STATUS_KINDS[code]!, stepNo: null, nameEn: null, nameAr: null, seq: list.length + 1 });
  }
  return list;
}

beforeAll(async () => {
  h.value = await startHarness();
  for (const key of ['employee', 'cfo', 'gm', 'finance', 'deptmanager', 'factorymanager']) tokens[key] = await h.value.login(key);
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

export async function exportConfiguration(): Promise<ConfigFile> {
  const r = await h.value.call('GET', '/configuration/export', { token: tokens.cfo!, raw: true });
  expect(r.status).toBe(200);
  return JSON.parse((r.body as Buffer).toString('utf8')) as ConfigFile;
}

export async function importFile(file: unknown, dryRun = false, token = tokens.cfo!): Promise<{ status: number; body: ImportReport }> {
  const r = await h.value.call('POST', '/configuration/import', { token, body: { file, dryRun } }) as unknown as { status: number; body: ImportReport & { privilegeChangeRequestId?: string } };
  if (r.status !== 202) return r;
  // Maker-checker: an expanding import waits whole; the other top approver checks it.
  const checker = token === tokens.gm ? tokens.cfo! : tokens.gm!;
  const approved = await h.value.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: checker, body: {} });
  if (approved.status !== 200) return { status: approved.status, body: r.body };
  const result = approved.body.result as { transferId: string; counts: ImportReport['counts']; warnings: string[] };
  return { status: 200, body: { ...r.body, status: 'applied', transferId: result.transferId, counts: result.counts, warnings: result.warnings } };
}

export const count = async (sql: string, params: unknown[] = []): Promise<number> => Number((await h.value.pool.query(sql, params)).rows[0].n);

export interface Totals {
  sites: number;
  departments: number;
  types: number;
  workflows: number;
  users: number;
  typeGrants: number;
  userSites: number;
  budgets: number;
}

export const totals = async (): Promise<Totals> => ({
  sites: await count('SELECT count(*)::int AS n FROM sites'),
  departments: await count('SELECT count(*)::int AS n FROM departments'),
  types: await count('SELECT count(*)::int AS n FROM document_types'),
  workflows: await count('SELECT count(*)::int AS n FROM workflows'),
  users: await count('SELECT count(*)::int AS n FROM users'),
  typeGrants: await count('SELECT count(*)::int AS n FROM user_type_grants'),
  userSites: await count('SELECT count(*)::int AS n FROM user_sites'),
  budgets: await count('SELECT count(*)::int AS n FROM department_budgets'),
});
