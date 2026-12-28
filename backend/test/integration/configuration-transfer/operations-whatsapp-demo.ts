import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { exportConfiguration, importFile, h, tokens } from './setup.js';

describe('operational configuration sections, WhatsApp receipts and demo safety (slice C)', () => {
  it('lands destinations pending, never weakens SoD, and carries quiet hours and mutes', async () => {
    await h.value.pool.query(
      `INSERT INTO notification_mutes (user_id, event)
       SELECT id, 'chat_message' FROM users WHERE lower(email) = 'employee@flow.test'
       UNION ALL
       SELECT id, 'break_glass' FROM users WHERE lower(email) = 'employee@flow.test'
       ON CONFLICT DO NOTHING`,
    );
    const file = await exportConfiguration();
    // Ordinary mutes travel; the break-glass mute never does.
    expect(file.notificationMutes).toContainEqual({ email: 'employee@flow.test', event: 'chat_message' });
    expect(file.notificationMutes).not.toContainEqual({ email: 'employee@flow.test', event: 'break_glass' });
    expect(file.sodRules).toContainEqual({ action: 'approve', creatorRole: '*', approverRole: '*', enabled: true });
    const weakened = {
      ...file,
      sodRules: [{ action: 'approve', creatorRole: '*', approverRole: '*', enabled: false }],
      outboundDestinations: [{
        scheme: 'https', host: 'slice-c.example.com', port: 443, basePath: '/hook',
        allowPrivate: false, purpose: 'manual',
      }],
      notificationPrefs: [{
        email: 'employee@flow.test', enabled: true, startMinute: 1320, endMinute: 420,
        timeZone: 'Africa/Cairo', digestMinutes: 60,
      }],
      notificationMutes: [
        { email: 'employee@flow.test', event: 'chat_message' },
        { email: 'employee@flow.test', event: 'announcement' },
        { email: 'employee@flow.test', event: 'awaiting_action' },
        { email: 'ghost@flow.test', event: 'chat_message' },
      ],
    };
    const report = await importFile(weakened);
    expect(report.status).toBe(200);
    expect(report.body.counts.outbound_destination).toMatchObject({ created: 1 });
    expect(report.body.counts.sod_rule).toMatchObject({ skipped: 1 });
    expect(report.body.counts.notification_prefs).toMatchObject({ created: 2, unchanged: 1, skipped: 2 });
    const dest = await h.value.pool.query(
      "SELECT status, approved_by_user_id FROM outbound_destinations WHERE host = 'slice-c.example.com'",
    );
    expect(dest.rows[0]).toMatchObject({ status: 'pending', approved_by_user_id: null });
    const sod = await h.value.pool.query(
      "SELECT enabled FROM sod_rules WHERE action = 'approve' AND creator_role = '*' AND approver_role = '*'",
    );
    expect(sod.rows[0].enabled).toBe(true);
    const prefs = await h.value.pool.query(
      `SELECT q.enabled, q.digest_minutes FROM notification_quiet_hours q
        JOIN users u ON u.id = q.user_id WHERE lower(u.email) = 'employee@flow.test'`,
    );
    expect(prefs.rows[0]).toMatchObject({ enabled: true, digest_minutes: 60 });
    const mutes = await h.value.pool.query(
      `SELECT m.event FROM notification_mutes m JOIN users u ON u.id = m.user_id
        WHERE lower(u.email) = 'employee@flow.test' ORDER BY m.event`,
    );
    // Announcement landed additively; awaiting_action was refused,
    // and the person's own break-glass mute was left standing.
    expect(mutes.rows.map((r) => r.event)).toEqual(['announcement', 'break_glass', 'chat_message']);
    // Re-import is a no-op for the destination: still pending, not approved.
    const again = await importFile(weakened);
    expect(again.body.counts.outbound_destination).toMatchObject({ unchanged: 1 });
  });

  it('applies signed WhatsApp receipts monotonically and refuses unsigned ones', async () => {
    process.env.WHATSAPP_APP_SECRET = 'slice-c-secret';
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'slice-c-verify';
    try {
      const verify = await h.value.call(
        'GET', '/productivity/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=slice-c-verify&hub.challenge=42',
      );
      expect(verify.status).toBe(200);
      const receipt = (status: string) => ({
        object: 'whatsapp_business_account',
        entry: [{ changes: [{ value: { statuses: [{ id: 'wamid.slice-c', status, timestamp: '1767225600', recipient_id: '201001234567' }] } }] }],
      });
      const signed = (body: unknown) => ({
        'x-hub-signature-256': `sha256=${createHmac('sha256', 'slice-c-secret').update(JSON.stringify(body)).digest('hex')}`,
      });
      const unsigned = await h.value.call('POST', '/productivity/whatsapp/webhook', { body: receipt('delivered') });
      expect(unsigned.status).toBe(403);
      for (const status of ['delivered', 'read', 'delivered']) {
        const body = receipt(status);
        const r = await h.value.call('POST', '/productivity/whatsapp/webhook', { body, headers: signed(body) });
        expect(r.status).toBe(200);
      }
      const row = await h.value.pool.query(
        "SELECT status, recipient_masked FROM whatsapp_deliveries WHERE provider_message_id = 'wamid.slice-c'",
      );
      expect(row.rows[0]).toMatchObject({ status: 'read', recipient_masked: '•••4567' });
    } finally {
      delete process.env.WHATSAPP_APP_SECRET;
      delete process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
    }
  });

  it('refuses to submit a demo paper into a real route', async () => {
    // A type with no required fields, so a demo draft can actually be
    // created (the seeded types all need fields and are skipped).
    await h.value.pool.query(
      `INSERT INTO document_types (code, name_en, name_ar, numbering_prefix, workflow_id, creator_roles, form_schema)
       SELECT 'DMO', 'Demo probe', 'مسبار', 'DMO', workflow_id, creator_roles,
              '{"amountRequired": false, "fields": []}'::jsonb
         FROM document_types WHERE code = 'CDV'
       ON CONFLICT (code) DO NOTHING`,
    );
    await h.value.pool.query(
      `INSERT INTO user_type_grants (user_id, doc_type_id, granted_by)
       SELECT u.id, t.id, u.id FROM users u, document_types t
        WHERE lower(u.email) = 'cfo@flow.test' AND t.code = 'DMO'
       ON CONFLICT DO NOTHING`,
    );
    const made = await h.value.call('POST', '/admin/demo-data', { token: tokens.cfo!, body: { action: 'create' } });
    expect(made.status).toBe(200);
    expect(made.body.created).toContain('DMO');
    const draft = await h.value.pool.query(
      `SELECT d.id, d.version FROM documents d JOIN users u ON u.id = d.creator_id
        WHERE lower(u.email) = 'cfo@flow.test' AND d.is_demo AND d.status = 'DRAFT' LIMIT 1`,
    );
    expect(draft.rows.length).toBe(1);
    const submit = await h.value.call('POST', `/documents/${draft.rows[0].id}/submit`, {
      token: tokens.cfo!, body: { version: draft.rows[0].version },
    });
    expect(submit.status).toBeGreaterThanOrEqual(400);
    const after = await h.value.pool.query('SELECT status, number FROM documents WHERE id = $1', [draft.rows[0].id]);
    expect(after.rows[0]).toMatchObject({ status: 'DRAFT', number: null });
    const detail = await h.value.call('GET', `/documents/${draft.rows[0].id}`, { token: tokens.cfo! });
    expect(detail.body.isDemo).toBe(true);
    expect(detail.body.actions.submit).toBe(false);
    await h.value.call('POST', '/admin/demo-data', { token: tokens.cfo!, body: { action: 'remove' } });
    await h.value.pool.query("DELETE FROM user_type_grants WHERE doc_type_id IN (SELECT id FROM document_types WHERE code = 'DMO')");
    await h.value.pool.query("DELETE FROM document_types WHERE code = 'DMO'");
  });
});
