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
  it('#55 email attachment files are stored on the paper, replay-safe', async () => {
    const pdf = Buffer.from('%PDF-1.4 demo invoice');
    const rawEmail = [
      'From: employee@flow.test',
      'Subject: [CDV] Email with invoice',
      'Message-ID: <partials-8@example.com>',
      'Content-Type: multipart/mixed; boundary="bb"',
      '',
      '--bb',
      'Content-Type: text/plain',
      '',
      'amount: 42',
      'currency: EGP',
      `site: ${h.sites.F1}`,
      'payee: Acme Supplies',
      'payment method: cash',
      'purpose: Invoice attached',
      '--bb',
      'Content-Type: application/pdf; name="invoice.pdf"',
      'Content-Disposition: attachment; filename="invoice.pdf"',
      'Content-Transfer-Encoding: base64',
      '',
      pdf.toString('base64'),
      '--bb--',
    ].join('\r\n');
    const first = await h.call('POST', '/productivity/email-paper', {
      token: tokens.employee, body: { rawEmail },
    });
    expect(first.status, JSON.stringify(first.body)).toBe(201);
    expect(first.body.attachments).toEqual([
      expect.objectContaining({ filename: 'invoice.pdf', stored: true }),
    ]);
    const documentId = first.body.document.id as string;
    const listed = await h.call('GET', `/documents/${documentId}/attachments`, { token: tokens.employee });
    expect(listed.body.items).toHaveLength(1);
    expect(listed.body.items[0].fileName).toBe('invoice.pdf');

    const replay = await h.call('POST', '/productivity/email-paper', {
      token: tokens.employee, body: { rawEmail },
    });
    expect(replay.body.replayed).toBe(true);
    const after = await h.call('GET', `/documents/${documentId}/attachments`, { token: tokens.employee });
    expect(after.body.items).toHaveLength(1);
  });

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

  it('#51 demo data is top-approver only, marked, and removable', async () => {
    const refused = await h.call('GET', '/admin/demo-data', { token: tokens.employee });
    expect(refused.status).toBe(403);
    const made = await h.call('POST', '/admin/demo-data', {
      token: tokens.cfo, body: { action: 'create' },
    });
    expect(made.status, JSON.stringify(made.body)).toBe(200);
    const status = await h.call('GET', '/admin/demo-data', { token: tokens.cfo });
    expect(status.body.demoDrafts).toBe(made.body.created.length);
    const removed = await h.call('POST', '/admin/demo-data', {
      token: tokens.cfo, body: { action: 'remove' },
    });
    expect(removed.body.removed).toBe(made.body.created.length);
    const after = await h.call('GET', '/admin/demo-data', { token: tokens.cfo });
    expect(after.body.demoDrafts).toBe(0);
    expect(after.body.demoTenant).toBeNull();

    // Demo tenant (#51): the toggle isolates demo papers in their own
    // marked location; no demo accounts are created.
    const refusedToggle = await h.call('POST', '/admin/demo-data', {
      token: tokens.employee, body: { action: 'tenant_on' },
    });
    expect(refusedToggle.status).toBe(403);
    const on = await h.call('POST', '/admin/demo-data', {
      token: tokens.cfo, body: { action: 'tenant_on' },
    });
    expect(on.status, JSON.stringify(on.body)).toBe(200);
    expect(on.body.demoTenant).toEqual({ code: 'DEMO', active: true });
    const onStatus = await h.call('GET', '/admin/demo-data', { token: tokens.cfo });
    expect(onStatus.body.demoTenant).toEqual({ code: 'DEMO', active: true });

    // A type with no required fields, so a demo draft can actually be
    // created (the seeded types all need fields and are skipped).
    await h.pool.query(
      `INSERT INTO document_types (code, name_en, name_ar, numbering_prefix, workflow_id, creator_roles, form_schema)
       SELECT 'DMO', 'Demo probe', 'مسبار', 'DMO', workflow_id, creator_roles,
              '{"amountRequired": false, "fields": []}'::jsonb
         FROM document_types WHERE code = 'CDV'`,
    );
    await h.pool.query(
      `INSERT INTO user_type_grants (user_id, doc_type_id, granted_by)
       SELECT u.id, t.id, u.id FROM users u, document_types t
        WHERE u.email LIKE 'cfo@%' AND t.code = 'DMO'`,
    );
    const madeInTenant = await h.call('POST', '/admin/demo-data', {
      token: tokens.cfo, body: { action: 'create' },
    });
    expect(madeInTenant.status, JSON.stringify(madeInTenant.body)).toBe(200);
    expect(madeInTenant.body.created).toContain('DMO');
    const placed = await h.pool.query(
      `SELECT s.code FROM documents d JOIN sites s ON s.id = d.site_id
        WHERE d.status = 'DRAFT' AND d.is_demo`,
    );
    expect(placed.rows.length).toBe(madeInTenant.body.created.length);
    expect(placed.rows.every((r: { code: string }) => r.code === 'DEMO')).toBe(true);

    // The demo tenant never travels in a configuration file (#59).
    const exported = await h.call('GET', '/configuration/export', { token: tokens.cfo });
    expect(exported.status).toBe(200);
    expect(exported.body.factories.map((f: { code: string }) => f.code)).not.toContain('DEMO');
    expect(exported.body.accounts.every(
      (a: { siteCodes: string[] }) => !a.siteCodes.includes('DEMO'),
    )).toBe(true);

    const off = await h.call('POST', '/admin/demo-data', {
      token: tokens.cfo, body: { action: 'tenant_off' },
    });
    expect(off.status, JSON.stringify(off.body)).toBe(200);
    expect(off.body).toEqual({ demoTenant: { code: 'DEMO', active: false }, removed: madeInTenant.body.created.length });
    const offStatus = await h.call('GET', '/admin/demo-data', { token: tokens.cfo });
    expect(offStatus.body.demoDrafts).toBe(0);
    expect(offStatus.body.demoTenant).toEqual({ code: 'DEMO', active: false });
    await h.pool.query("DELETE FROM user_type_grants WHERE doc_type_id IN (SELECT id FROM document_types WHERE code = 'DMO')");
    await h.pool.query("DELETE FROM document_types WHERE code = 'DMO'");
    const assigned = await h.pool.query(
      "SELECT count(*)::int AS n FROM user_sites us JOIN sites s ON s.id = us.site_id WHERE s.code = 'DEMO'",
    );
    expect(assigned.rows[0].n).toBe(0);

    // Real work in the demo location blocks turning it off, unchanged.
    await h.call('POST', '/admin/demo-data', { token: tokens.cfo, body: { action: 'tenant_on' } });
    await h.pool.query(
      `INSERT INTO departments (site_id, name_en, name_ar)
       SELECT id, 'Demo probe', 'مسبار' FROM sites WHERE code = 'DEMO'`,
    );
    const blocked = await h.call('POST', '/admin/demo-data', {
      token: tokens.cfo, body: { action: 'tenant_off' },
    });
    expect(blocked.status).toBe(422);
    const stillOn = await h.call('GET', '/admin/demo-data', { token: tokens.cfo });
    expect(stillOn.body.demoTenant).toEqual({ code: 'DEMO', active: true });
    await h.pool.query("DELETE FROM departments WHERE name_en = 'Demo probe'");
    const offAgain = await h.call('POST', '/admin/demo-data', {
      token: tokens.cfo, body: { action: 'tenant_off' },
    });
    expect(offAgain.status, JSON.stringify(offAgain.body)).toBe(200);
  });

  it('#63 WhatsApp auto-send is announcement-gated; manual link for everyone', async () => {
    const manual = await h.call('POST', '/productivity/whatsapp/send', {
      token: tokens.employee,
      body: { phone: '+20 100 123 4567', message: 'Hello', parameters: [] },
    });
    expect(manual.status).toBe(200);
    expect(manual.body.sent).toBe(false);
    expect(manual.body.reason).toBe('manual_only');
    expect(manual.body.manualLink).toContain('https://wa.me/201001234567');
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
