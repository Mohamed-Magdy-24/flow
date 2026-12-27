import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { renderVoucherHtml } from '../../../src/infrastructure/pdf/voucher-pdf.js';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tok: Record<string, string> = {};

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

beforeAll(async () => {
  h.value = await startHarness();
  for (const who of ['cfo', 'gm', 'employee', 'employee2', 'deptmanager', 'factorymanager']) tok[who] = await h.value.login(who);
}, 240_000);

afterAll(async () => {
  await h.value?.stop();
});

export const ids = async (who: string, url: string): Promise<string[]> => {
  const r = await h.value.call('GET', url, { token: tok[who]! });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return (r.body.items as { id: string }[]).map((x) => x.id);
};

export const inboxIds = (who: string) => ids(who, '/inbox?page=1&page_size=50');

export const visibleIds = (who: string) => ids(who, '/documents?scope=visible&page=1&page_size=50');

export const badge = async (who: string): Promise<number> => {
  const r = await h.value.call('GET', '/inbox?page=1&page_size=1', { token: tok[who]! });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.total as number;
};

export const approve = async (who: string, id: string) => {
  const d = await h.value.call('GET', `/documents/${id}`, { token: tok[who]! });
  expect(d.status, JSON.stringify(d.body)).toBe(200);
  expect(d.body.actions.approve).toBe(true);
  expect((await h.value.call('POST', `/documents/${id}/approve`, { token: tok[who]!, body: { version: d.body.version } })).status).toBe(204);
};

describe('admin creates the cycle, creator raises the paper, holders approve it, the voucher prints it', () => {
  it('walks the whole chain with inbox, badge and list agreeing at every stage', async () => {
    const made = await h.value.call('POST', '/admin/document-types', {
      token: tok.cfo!,
      body: {
        code: 'VFY',
        nameEn: 'Verification paper',
        nameAr: 'ورقة تحقق',
        creatorRoles: ['standard_user'],
        amountRequired: true,
        minAttachments: 0,
        enabled: true,
        terminalState: 'APPROVED',
        fields: [{ key: 'purpose', type: 'text', required: true, labelKey: 'custom.purpose', labelEn: 'Purpose', labelAr: 'الغرض' }],
        steps: [
          { roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve' },
          { roleCode: 'factory_manager', resolver: 'creator_factory_manager', actionKind: 'approve' },
        ],
      },
    });
    expect(made.status, JSON.stringify(made.body)).toBe(201);

    // The creator is granted the new type; only then is it offered to them.
    const me = await h.value.call('GET', '/me', { token: tok.employee! });
    const granted = await h.value.call('PUT', `/access/users/${me.body.id}`, {
      token: tok.cfo!,
      body: { typeCodes: ['VFY'], siteIds: [h.value.sites.F1] },
    });
    expect(granted.status, JSON.stringify(granted.body)).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${granted.body.privilegeChangeRequestId}/approve`, { token: tok.gm!, body: {} })).status).toBe(200);
    const offered = await h.value.call('GET', '/document-types', { token: tok.employee! });
    expect((offered.body.items as { code: string }[]).map((t) => t.code)).toContain('VFY');
    const notOffered = await h.value.call('GET', '/document-types', { token: tok.employee2! });
    expect((notOffered.body.items as { code: string }[]).map((t) => t.code)).not.toContain('VFY');

    const draft = await h.value.call('POST', '/documents', {
      token: tok.employee!,
      body: { typeCode: 'VFY', siteId: h.value.sites.F1, summary: 'Verify the chain', amount: '1500.50', currency: 'EGP', payload: { purpose: 'Pump repair' } },
    });
    expect(draft.status, JSON.stringify(draft.body)).toBe(201);
    const id = draft.body.id as string;

    // A draft is the creator's alone: no holder queue, badge or list carries it yet.
    const badgeBefore = await badge('deptmanager');
    expect(await inboxIds('deptmanager')).not.toContain(id);
    expect(await visibleIds('deptmanager')).not.toContain(id);

    const d = await h.value.call('GET', `/documents/${id}`, { token: tok.employee! });
    expect((await h.value.call('POST', `/documents/${id}/submit`, { token: tok.employee!, body: { version: d.body.version } })).status).toBe(204);
    const submitted = await h.value.call('GET', `/documents/${id}`, { token: tok.employee! });
    expect(submitted.body.status).toBe('IN_REVIEW');
    expect(submitted.body.currentStep).toBe(1);
    expect(submitted.body.number).toMatch(/^VFY-BNF-\d{4}-\d{5}$/);

    // Stage 1 is the department manager's: queue, badge and list all show it to them,
    // and to nobody else on the route yet.
    expect(await inboxIds('deptmanager')).toContain(id);
    expect(await badge('deptmanager')).toBe(badgeBefore + 1);
    expect(await visibleIds('deptmanager')).toContain(id);
    expect(await inboxIds('factorymanager')).not.toContain(id);
    expect(await inboxIds('employee')).not.toContain(id);

    await approve('deptmanager', id);
    expect(await inboxIds('deptmanager')).not.toContain(id);
    expect(await badge('deptmanager')).toBe(badgeBefore);
    expect(await inboxIds('factorymanager')).toContain(id);
    expect(await visibleIds('factorymanager')).toContain(id);

    await approve('factorymanager', id);
    const done = await h.value.call('GET', `/documents/${id}`, { token: tok.employee! });
    expect(done.body.status).toBe('APPROVED');
    expect(await inboxIds('factorymanager')).not.toContain(id);
    // Creator, both approvers: the handover names the whole walk.
    expect(done.body.handover.length).toBeGreaterThanOrEqual(3);

    // The paperwork: the voucher prints the finished paper, not the stored keys.
    const principal = await h.value.services.users.loadPrincipal(h.value.pool, h.value.ids['employee']!);
    const data = await h.value.services.documentReads.voucher(principal!, id);
    const statusEntry = data.detail.currentStatus as { nameEn: string; nameAr: string } | null;
    expect(statusEntry).toBeTruthy();
    const roleRows = await h.value.pool.query<{ code: string; name_en: string; name_ar: string }>('SELECT code, name_en, name_ar FROM roles');
    const roleNames = Object.fromEntries(roleRows.rows.map((r) => [r.code, { en: r.name_en, ar: r.name_ar }]));
    const html = (lang: 'en' | 'ar') =>
      renderVoucherHtml(
        {
          number: data.detail.number,
          id: data.detail.id,
          typeCode: data.detail.typeCode,
          typeName: lang === 'ar' ? data.typeNameAr : data.typeNameEn,
          siteCode: data.detail.siteCode,
          status: data.detail.status,
          statusName: lang === 'ar' ? statusEntry!.nameAr : statusEntry!.nameEn,
          summary: data.detail.summary,
          amount: data.detail.amount ?? null,
          currency: data.detail.currency,
          creatorName: data.detail.creatorName,
          revision: data.detail.revision,
          payload: data.detail.payload,
          fields: data.fields,
          payment: null,
          steps: [],
          workflowSteps: data.detail.workflowSteps,
          roleNames,
          signatures: data.signatures,
        },
        lang,
        'https://flow.example/documents/1',
      );
    const en = html('en');
    expect(en).toContain(done.body.number);
    expect(en).toContain('1,500.50');
    expect(en).toContain('EGP');
    expect(en).toContain('Purpose');
    expect(en).toContain('Pump repair');
    expect(en).toContain(statusEntry!.nameEn);
    expect(en).not.toContain('<th>purpose</th>');
    const ar = html('ar');
    expect(ar).toContain('الغرض');
    expect(ar).toContain(statusEntry!.nameAr);
    expect(ar).not.toContain('APPROVED');
  }, 120_000);
});
