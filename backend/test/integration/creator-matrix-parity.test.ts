import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CAPABILITIES } from '../../src/domain/capabilities.js';
import { renderVoucherHtml } from '../../src/infrastructure/pdf/voucher-pdf.js';
import { startHarness, type Harness } from './harness.js';

/**
 * One walk through the whole promise, in the order a person lives it: an administrator
 * creates a paper type and its cycle, a creator raises the paper, each holder finds it
 * in the approvals queue (and the badge count behind it) and in the all-documents list
 * exactly while the stage is theirs, the chain approves to the terminal state, and the
 * voucher that leaves the building carries the number, the amount, the field labels and
 * the localized status. The pieces were covered separately (approval-chain on a seeded
 * type, paper-round-trip without approval, voucher-pdf-labels in review); nothing tied
 * an admin-created cycle to a finished, printable paper.
 *
 * The second half pins the permission matrix the two clients read: /me must carry the
 * role catalogue flags both screens filter by, and neither client may hardcode the
 * admin-grant-only roles — the phone used to filter 'cfo'/'gm' by name, which offered
 * 'administrator' (also admin-grant-only) to accounts the web hides it from.
 */
let h: Harness;
const tok: Record<string, string> = {};
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

beforeAll(async () => {
  h = await startHarness();
  for (const who of ['cfo', 'employee', 'employee2', 'deptmanager', 'factorymanager']) tok[who] = await h.login(who);
}, 240_000);

afterAll(async () => {
  await h?.stop();
});

const ids = async (who: string, url: string): Promise<string[]> => {
  const r = await h.call('GET', url, { token: tok[who]! });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return (r.body.items as { id: string }[]).map((x) => x.id);
};
const inboxIds = (who: string) => ids(who, '/inbox?page=1&page_size=50');
const visibleIds = (who: string) => ids(who, '/documents?scope=visible&page=1&page_size=50');
/** The badge both clients draw: the inbox total from a one-row probe. */
const badge = async (who: string): Promise<number> => {
  const r = await h.call('GET', '/inbox?page=1&page_size=1', { token: tok[who]! });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.total as number;
};
const approve = async (who: string, id: string) => {
  const d = await h.call('GET', `/documents/${id}`, { token: tok[who]! });
  expect(d.status, JSON.stringify(d.body)).toBe(200);
  expect(d.body.actions.approve).toBe(true);
  expect((await h.call('POST', `/documents/${id}/approve`, { token: tok[who]!, body: { version: d.body.version } })).status).toBe(204);
};

describe('admin creates the cycle, creator raises the paper, holders approve it, the voucher prints it', () => {
  it('walks the whole chain with inbox, badge and list agreeing at every stage', async () => {
    const made = await h.call('POST', '/admin/document-types', {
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
    const me = await h.call('GET', '/me', { token: tok.employee! });
    const granted = await h.call('PUT', `/access/users/${me.body.id}`, {
      token: tok.cfo!,
      body: { typeCodes: ['VFY'], siteIds: [h.sites.F1] },
    });
    expect(granted.status, JSON.stringify(granted.body)).toBe(204);
    const offered = await h.call('GET', '/document-types', { token: tok.employee! });
    expect((offered.body.items as { code: string }[]).map((t) => t.code)).toContain('VFY');
    const notOffered = await h.call('GET', '/document-types', { token: tok.employee2! });
    expect((notOffered.body.items as { code: string }[]).map((t) => t.code)).not.toContain('VFY');

    const draft = await h.call('POST', '/documents', {
      token: tok.employee!,
      body: { typeCode: 'VFY', siteId: h.sites.F1, summary: 'Verify the chain', amount: '1500.50', currency: 'EGP', payload: { purpose: 'Pump repair' } },
    });
    expect(draft.status, JSON.stringify(draft.body)).toBe(201);
    const id = draft.body.id as string;

    // A draft is the creator's alone: no holder queue, badge or list carries it yet.
    const badgeBefore = await badge('deptmanager');
    expect(await inboxIds('deptmanager')).not.toContain(id);
    expect(await visibleIds('deptmanager')).not.toContain(id);

    const d = await h.call('GET', `/documents/${id}`, { token: tok.employee! });
    expect((await h.call('POST', `/documents/${id}/submit`, { token: tok.employee!, body: { version: d.body.version } })).status).toBe(204);
    const submitted = await h.call('GET', `/documents/${id}`, { token: tok.employee! });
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
    const done = await h.call('GET', `/documents/${id}`, { token: tok.employee! });
    expect(done.body.status).toBe('APPROVED');
    expect(await inboxIds('factorymanager')).not.toContain(id);
    // Creator, both approvers: the handover names the whole walk.
    expect(done.body.handover.length).toBeGreaterThanOrEqual(3);

    // The paperwork: the voucher prints the finished paper, not the stored keys.
    const principal = await h.services.users.loadPrincipal(h.pool, h.ids['employee']!);
    const data = await h.services.documentReads.voucher(principal!, id);
    const statusEntry = data.detail.currentStatus as { nameEn: string; nameAr: string } | null;
    expect(statusEntry).toBeTruthy();
    const roleRows = await h.pool.query<{ code: string; name_en: string; name_ar: string }>('SELECT code, name_en, name_ar FROM roles');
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

describe('the role and capability matrix both clients read', () => {
  it('/me carries roleDetails flags for every catalog role, for creator, holder and admin alike', async () => {
    for (const who of ['employee', 'deptmanager', 'cfo']) {
      const me = await h.call('GET', '/me', { token: tok[who]! });
      expect(me.status).toBe(200);
      const details = me.body.catalog.roleDetails as { code: string; adminGrantOnly: boolean; topApprover: boolean }[];
      expect(details, who).toBeTruthy();
      expect(details.map((r) => r.code).sort()).toEqual([...me.body.catalog.roles].sort());
      // The flags the screens filter by, as data — including administrator, the one
      // the phone's hardcoded cfo/gm filter used to offer by mistake.
      expect(details.filter((r) => r.adminGrantOnly).map((r) => r.code).sort()).toEqual(['administrator', 'cfo', 'gm']);
      expect(details.filter((r) => r.topApprover).map((r) => r.code).sort()).toEqual(['cfo', 'gm']);
      for (const c of CAPABILITIES) expect(typeof me.body.effective[c.key], `${who} ${c.key}`).toBe('boolean');
    }
  });

  it('neither client hardcodes the admin-grant-only roles; both filter on the catalogue flag', () => {
    const usersDir = path.join(ROOT, 'mobile/lib/features/settings/presentation/views'); const mobileUsers = [readFileSync(path.join(usersDir, 'users_screen.dart'), 'utf8'), ...readdirSync(path.join(usersDir, 'users_screen_widgets')).filter((f) => f.endsWith('.dart')).map((f) => readFileSync(path.join(usersDir, 'users_screen_widgets', f), 'utf8'))].join('\n');
    const webUsersDir = path.join(ROOT, 'web/src/features/settings/UsersPage_parts');
    const webUsers = [
      readFileSync(path.join(ROOT, 'web/src/features/settings/UsersPage.tsx'), 'utf8'),
      ...readdirSync(webUsersDir).filter((f) => f.endsWith('.tsx')).map((f) => readFileSync(path.join(webUsersDir, f), 'utf8')),
    ].join('\n');
    for (const [name, src] of [['mobile', mobileUsers], ['web', webUsers]] as const) {
      expect(src, name).toContain('adminGrantOnly');
      expect(src, name).not.toMatch(/!=\s*'cfo'|!==\s*'cfo'|!=\s*"cfo"/);
      expect(src, name).not.toMatch(/!=\s*'gm'|!==\s*'gm'|!=\s*"gm"/);
    }
    // The phone's offline fallback mirrors the seeded catalogue, flags included, so a
    // missing catalog cannot silently offer a top role or hide a stage role.
    const appConfig = readFileSync(path.join(ROOT, 'mobile/lib/core/config/app_config.dart'), 'utf8');
    for (const code of ['cfo', 'gm', 'administrator']) expect(appConfig).toContain(`'${code}'`);
    expect(appConfig).toContain('adminGrantOnly');
  });

  it('motion is always full: no reduced-motion mode anywhere', () => {
    const motion = readFileSync(path.join(ROOT, 'web/src/design-system/tokens/motion.css'), 'utf8');
    const skeleton = readFileSync(path.join(ROOT, 'web/src/design-system/components/Skeleton/Skeleton.css'), 'utf8');
    expect(skeleton).not.toContain('prefers-reduced-motion');
    expect(motion).not.toContain('prefers-reduced-motion');
    const canvas = readFileSync(path.join(ROOT, 'web/src/features/settings/CanvasBoard.css'), 'utf8');
    expect(canvas).not.toMatch(/transition:[^;]*\d+ms/);
    expect(motion).toContain('--duration-draw:');
    const motionDir = path.join(ROOT, 'web/src/design-system/components/Motion/Motion_parts'); const motionCss = readdirSync(motionDir).sort().map((f) => readFileSync(path.join(motionDir, f), 'utf8')).join('\n');
    expect(motionCss.match(/var\(--duration-draw\)/g)!.length).toBeGreaterThanOrEqual(2);
  });
});
