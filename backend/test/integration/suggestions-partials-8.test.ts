import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

describe('suggestions partials (#34/#36/#37/#43/#51/#55/#59/#63 slice)', () => {
  it('#36 notification list offers approve/return and the act decides', async () => {
    const created = await h.call('POST', '/documents', {
      token: tokens.employee,
      body: {
        typeCode: 'CDV', siteId: h.sites.F1, summary: 'Act from notification',
        amount: '10', currency: 'EGP',
        payload: { payee: 'Delta', paymentMethod: 'transfer', purpose: 'Partials' },
      },
    });
    const id = created.body.id as string;
    const draft = await h.call('GET', `/documents/${id}`, { token: tokens.employee });
    await h.call('POST', `/documents/${id}/submit`, {
      token: tokens.employee, body: { version: draft.body.version },
    });
    const notes = await h.call('GET', '/notifications?page=1&page_size=50', { token: tokens.deptmanager });
    const note = (notes.body.items as { documentId: string; actions: string[]; documentVersion: number; id: string }[])
      .find((n) => n.documentId === id && n.actions?.includes('approve'));
    expect(note, JSON.stringify(notes.body.items)).toBeTruthy();
    const acted = await h.call('POST', `/notifications/${note!.id}/act`, {
      token: tokens.deptmanager,
      body: { action: 'approve', version: note!.documentVersion },
    });
    expect(acted.status, JSON.stringify(acted.body)).toBe(200);
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.employee });
    expect(detail.body.currentStep).toBeGreaterThan(1);
  });

  it('#59 archive policy travels in the configuration file', async () => {
    const exported = await h.call('GET', '/configuration/export', { token: tokens.cfo });
    expect(exported.status).toBe(200);
    const file = exported.body as { archivePolicy: { autoArchiveDays: number } };
    expect(file.archivePolicy.autoArchiveDays).toBeGreaterThanOrEqual(0);
    const original = file.archivePolicy.autoArchiveDays;
    file.archivePolicy.autoArchiveDays = original + 7;
    const preview = await h.call('POST', '/configuration/import', {
      token: tokens.cfo, body: { file, dryRun: true },
    });
    expect(preview.status, JSON.stringify(preview.body)).toBe(200);
    expect(preview.body.counts.archive_policy.updated).toBe(1);
    const applied = await h.call('POST', '/configuration/import', {
      token: tokens.cfo, body: { file, dryRun: false },
    });
    expect(applied.status, JSON.stringify(applied.body)).toBe(200);
    const row = await h.pool.query('SELECT auto_archive_days FROM archive_policy WHERE id = 1');
    expect(row.rows[0].auto_archive_days).toBe(original + 7);
    await h.pool.query('UPDATE archive_policy SET auto_archive_days = $1 WHERE id = 1', [original]);
  });

  it('#59 automations travel in the configuration file, paused, secrets stripped', async () => {
    const cfo = await h.pool.query("SELECT id, email FROM users WHERE email LIKE 'cfo@%' LIMIT 1");
    const definition = {
      version: 1,
      nodes: [
        { id: 't', kind: 'trigger', labelEn: '', labelAr: '', x: 0, y: 0, config: { type: 'paper_created' } },
        { id: 'w', kind: 'action', labelEn: '', labelAr: '', x: 1, y: 0, config: { action: 'webhook', url: 'https://example.com/hook', headers: { Authorization: '•••' }, headersCipher: 'sealed-cipher', secret: 'sealed', body: '{}' } },
        { id: 'e', kind: 'end', labelEn: '', labelAr: '', x: 2, y: 0, config: {} },
      ],
      edges: [
        { from: 't', to: 'w', when: null },
        { from: 'w', to: 'e', when: null },
      ],
    };
    const made = await h.pool.query(
      `INSERT INTO automation_workflows (name_en, name_ar, owner_user_id, acting_user_id, status, created_by)
       VALUES ('Config travel probe', 'مسبار', $1, $1, 'live', $1) RETURNING id`,
      [cfo.rows[0].id],
    );
    const version = await h.pool.query(
      `INSERT INTO automation_versions (workflow_id, version_no, definition, status, created_by)
       VALUES ($1, 1, $2, 'published', $3) RETURNING id`,
      [made.rows[0].id, JSON.stringify(definition), cfo.rows[0].id],
    );
    await h.pool.query('UPDATE automation_workflows SET current_version_id = $1 WHERE id = $2', [version.rows[0].id, made.rows[0].id]);

    const exported = await h.call('GET', '/configuration/export', { token: tokens.cfo });
    expect(exported.status).toBe(200);
    const file = exported.body as { automations: { nameEn: string; strippedHeaders: string[] }[] };
    const probe = file.automations.find((a) => a.nameEn === 'Config travel probe');
    expect(probe).toBeTruthy();
    expect(probe!.strippedHeaders).toContain('Authorization');
    expect(JSON.stringify(file)).not.toContain('sealed-cipher');

    await h.pool.query('DELETE FROM automation_workflows WHERE id = $1', [made.rows[0].id]);
    const applied = await h.call('POST', '/configuration/import', {
      token: tokens.cfo, body: { file, dryRun: false },
    });
    expect(applied.status, JSON.stringify(applied.body)).toBe(200);
    expect(applied.body.counts.automation.created).toBe(1);
    const landed = await h.pool.query(
      `SELECT w.status, v.status AS version_status FROM automation_workflows w
       JOIN automation_versions v ON v.workflow_id = w.id WHERE w.name_en = 'Config travel probe'`,
    );
    expect(landed.rows[0]).toEqual({ status: 'paused', version_status: 'draft' });
    await h.pool.query("DELETE FROM automation_workflows WHERE name_en = 'Config travel probe'");
  });
});
