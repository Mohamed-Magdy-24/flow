import { afterAll, beforeAll, expect } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

beforeAll(async () => {
  h.value = await startHarness();
  for (const key of ['employee', 'deptmanager', 'accountsmanager', 'accountant', 'cfo', 'gm']) {
    tokens[key] = await h.value.login(key);
  }
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

export const granted: string[] = [];

export const step = (roleCode: string, resolver: string) => ({
  roleCode,
  resolver,
  actionKind: 'approve',
  returnTo: 'creator',
  requiresSignature: false,
});

export async function makeType(code: string, steps: unknown[]) {
  const r = await h.value.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code,
      nameEn: `Test ${code}`,
      nameAr: `اختبار ${code}`,
      creatorRoles: ['standard_user'],
      amountRequired: true,
      minAttachments: 0,
      enabled: true,
      requiresSignature: false,
      allowSelfPayment: false,
      fields: [{ key: 'item', type: 'text', required: true, labelKey: 'custom.item' }],
      terminalState: 'APPROVED',
      steps,
      statuses: [],
    },
  });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  const me = await h.value.call('GET', '/me', { token: tokens.employee! });
  granted.push(code);
  const grant = await h.value.call('PUT', `/access/users/${me.body.id}`, {
    token: tokens.cfo!,
    body: { typeCodes: granted, siteIds: [h.value.sites.F1] },
  });
  if (grant.status === 202) {
    expect((await h.value.call('POST', `/privilege-changes/${grant.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
  } else {
    expect(grant.status).toBe(204);
  }
  const types = await h.value.call('GET', '/admin/document-types', { token: tokens.cfo! });
  return types.body.items.find((t: { code: string }) => t.code === code) as { id: string; workflowId: string };
}

export interface Card {
  label: string;
  kind?: string;
  role?: string;
  config?: Record<string, unknown>;
}

export async function saveCycleRaw(workflowId: string, cards: Card[], edges: { from: string; to: string; branch?: 'true' | 'false' }[]) {
  const nodes = [
    { id: 'trigger', kind: 'trigger', label: 'Paper raised', icon: 'send', posX: 40, posY: 40, ownerKind: 'none', ownerRole: null, stepNo: null, config: {}, condition: null },
    ...cards.map((card, i) => ({
      id: card.label,
      kind: card.kind ?? 'approval',
      label: card.label,
      icon: 'check',
      posX: 340 + i * 320,
      posY: 40,
      ownerKind: card.role ? 'role' : 'none',
      ownerRole: card.role ?? null,
      stepNo: null,
      config: card.config ?? {},
      condition: null,
    })),
  ];
  return h.value.call('PUT', `/admin/cycles/${workflowId}`, {
    token: tokens.cfo!,
    body: { nodes, edges: edges.map((e) => ({ from: e.from, to: e.to, branch: e.branch ?? null })) },
  });
}

export async function saveCycle(workflowId: string, cards: Card[], edges: { from: string; to: string; branch?: 'true' | 'false' }[]) {
  const r = await saveCycleRaw(workflowId, cards, edges);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  // A save stores a draft and the harness publishes it; the derived step numbers live on the
  // cycle, so they are read back from the live board rather than from the save response.
  const live = await h.value.call('GET', '/admin/cycles', { token: tokens.cfo! });
  const cycle = (live.body as { items: { id: string; nodes: { label: string; kind: string; stepNo: number | null }[] }[] }).items.find((c) => c.id === workflowId);
  return cycle as { nodes: { label: string; kind: string; stepNo: number | null }[] };
}

export const detail = async (id: string, as = 'employee') => (await h.value.call('GET', `/documents/${id}`, { token: tokens[as]! })).body;

export async function act(id: string, as: string, action: string, extra: Record<string, unknown> = {}) {
  const d = await detail(id, as);
  return h.value.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version: d.version, ...extra } });
}

export async function draft(typeCode: string) {
  const r = await h.value.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode, siteId: h.value.sites.F1, summary: 'Stationery for the finance office', amount: '12000.00', currency: 'EGP', payload: { item: 'Stationery' } },
  });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.id as string;
}

export const childOf = async (parentId: string) => {
  const links = await h.value.call('GET', `/documents/${parentId}/links`, { token: tokens.employee! });
  expect(links.body.children).toHaveLength(1);
  return links.body.children[0] as { childId: string; childTypeCode: string; kind: string; resolvedBranch: string | null };
};
