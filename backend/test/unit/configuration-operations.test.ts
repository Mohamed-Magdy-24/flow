import type pg from 'pg';
import { describe, expect, it, vi } from 'vitest';
import type { ConfigOutboundDestination, ConfigNotificationPrefs, ConfigSodRule } from '../../src/domain/configuration-operations.js';
import type { RecordChange } from '../../src/application/configuration-travel-refs.js';
import {
  applyNotificationPrefs, applyOutboundDestinations, applySodRules,
  exportNotificationPrefs, exportOutboundDestinations, exportSodRules,
} from '../../src/application/configuration-operations.js';

const SITE = '11111111-1111-1111-1111-111111111111';

/** A client whose answers are scripted per SQL shape; every query is recorded. */
function client(answers: { rows: unknown[] }[] = []) {
  const sql: string[] = [];
  const queue = [...answers];
  const query = vi.fn(async (text: string) => {
    sql.push(text.replace(/\s+/g, ' ').trim());
    if (/FROM users WHERE status/.test(text)) return { rows: [{ id: 'u1', email: 'a@example.com' }] };
    if (/FROM sites/.test(text)) return { rows: [{ id: SITE, code: 'CAI', is_demo: false }] };
    if (/FROM document_types/.test(text)) return { rows: [] };
    return queue.shift() ?? { rows: [] };
  });
  return { tx: { query } as unknown as pg.PoolClient, query, sql };
}

function recorder() {
  const changes: { entity: string; key: string; action: string; detail?: unknown }[] = [];
  return {
    changes,
    record: ((entity: string, key: string, action: string, detail?: unknown) => {
      changes.push({ entity, key, action, detail });
    }) as unknown as RecordChange,
  };
}

const destination = (over: Partial<ConfigOutboundDestination> = {}): ConfigOutboundDestination => ({
  scheme: 'https', host: 'erp.example.com', port: 443, basePath: '/api', allowPrivate: false, purpose: 'integration_endpoint', ...over,
});
const rule = (over: Partial<ConfigSodRule> = {}): ConfigSodRule => ({
  action: 'approve', creatorRole: 'cfo', approverRole: 'gm', enabled: true, ...over,
});
const pref = (over: Partial<ConfigNotificationPrefs> = {}): ConfigNotificationPrefs => ({
  email: 'a@example.com', enabled: true, startMinute: 1320, endMinute: 420, timeZone: 'Africa/Cairo', digestMinutes: 60, ...over,
});

describe('what an export carries', () => {
  it('reads destinations, rules and quiet hours into the file shapes', async () => {
    const d = client([{ rows: [{ scheme: 'https', host: 'erp.example.com', port: 443, base_path: '/api', allow_private: false, purpose: 'integration_endpoint' }] }]);
    expect(await exportOutboundDestinations({ query: d.query } as unknown as pg.Pool)).toEqual([destination()]);
    expect(d.sql[0]).toContain("status <> 'revoked'");

    const r = client([{ rows: [{ action: 'approve', creator_role: 'cfo', approver_role: 'gm', enabled: true }] }]);
    expect(await exportSodRules({ query: r.query } as unknown as pg.Pool)).toEqual([rule()]);

    const p = client([{ rows: [{ email: 'a@example.com', enabled: true, start_minute: 1320, end_minute: 420, time_zone: 'Africa/Cairo', digest_minutes: 60 }] }]);
    expect(await exportNotificationPrefs({ query: p.query } as unknown as pg.Pool)).toEqual([pref()]);
  });

  it('treats a missing digest as no digest', async () => {
    const p = client([{ rows: [{ email: 'a@example.com', enabled: false, start_minute: 0, end_minute: 0, time_zone: 'UTC', digest_minutes: null }] }]);
    expect(await exportNotificationPrefs({ query: p.query } as unknown as pg.Pool))
      .toEqual([pref({ email: 'a@example.com', enabled: false, startMinute: 0, endMinute: 0, timeZone: 'UTC', digestMinutes: 0 })]);
  });
});

describe('importing outbound destinations', () => {
  it('lands a new one pending and records it', async () => {
    const { tx } = client([{ rows: [{ id: 'd1' }] }]);
    const { changes, record } = recorder();
    const warnings: string[] = [];
    await applyOutboundDestinations(tx, [destination()], 'u1', record, warnings);
    expect(warnings).toEqual([]);
    expect(changes).toEqual([{ entity: 'outbound_destination', key: 'https://erp.example.com:443/api', action: 'created', detail: { status: 'pending' } }]);
  });

  it('records an existing destination as unchanged, and never resurrects it', async () => {
    const { tx, sql } = client([{ rows: [] }]);
    const { changes, record } = recorder();
    await applyOutboundDestinations(tx, [destination()], 'u1', record, []);
    expect(changes[0]).toMatchObject({ action: 'unchanged' });
    expect(sql.join(' ')).toContain('ON CONFLICT (scheme, host, port, base_path) DO NOTHING');
  });

  it('skips an address this installation refuses, with the reason in the report', async () => {
    const { tx } = client();
    const { changes, record } = recorder();
    const warnings: string[] = [];
    await applyOutboundDestinations(tx, [destination({ host: '169.254.169.254', basePath: '/latest' })], 'u1', record, warnings);
    expect(changes).toEqual([{
      entity: 'outbound_destination', key: 'https://169.254.169.254:443/latest', action: 'skipped', detail: { reason: 'refused address' },
    }]);
    expect(warnings[0]).toContain('refuses that address');
  });
});

describe('importing separation-of-duties rules', () => {
  it('does nothing at all for an empty list', async () => {
    const { tx, query } = client();
    await applySodRules(tx, [], recorder().record, []);
    expect(query).not.toHaveBeenCalled();
  });

  it('skips a rule naming a role this installation does not have', async () => {
    const { tx } = client([{ rows: [{ code: 'cfo' }, { code: 'gm' }] }]);
    const { changes, record } = recorder();
    const warnings: string[] = [];
    await applySodRules(tx, [rule({ approverRole: 'auditor' })], record, warnings);
    expect(changes[0]).toMatchObject({ action: 'skipped', detail: { reason: 'unknown role' } });
    expect(warnings[0]).toContain('no role auditor');
  });

  it('creates a rule the installation does not have', async () => {
    const { tx } = client([{ rows: [{ code: 'cfo' }, { code: 'gm' }] }, { rows: [] }]);
    const { changes, record } = recorder();
    await applySodRules(tx, [rule()], record, []);
    expect(changes[0]).toMatchObject({ action: 'created', detail: { enabled: true } });
  });

  it('strengthens a disabled rule, never loosens an enabled one', async () => {
    const strengthen = client([
      { rows: [{ code: 'cfo' }, { code: 'gm' }] },
      { rows: [{ action: 'approve', creator_role: 'cfo', approver_role: 'gm', enabled: false }] },
    ]);
    const a = recorder();
    await applySodRules(strengthen.tx, [rule({ enabled: true })], a.record, []);
    expect(a.changes[0]).toMatchObject({ action: 'updated', detail: { enabled: true } });

    const loosen = client([
      { rows: [{ code: 'cfo' }, { code: 'gm' }] },
      { rows: [{ action: 'approve', creator_role: 'cfo', approver_role: 'gm', enabled: true }] },
    ]);
    const b = recorder();
    const warnings: string[] = [];
    await applySodRules(loosen.tx, [rule({ enabled: false })], b.record, warnings);
    expect(b.changes[0]).toMatchObject({ action: 'skipped', detail: { reason: 'would weaken' } });
    expect(warnings[0]).toContain('cannot disable it');
    expect(loosen.sql.some((q) => /UPDATE sod_rules SET enabled = false/.test(q))).toBe(false);
  });

  it('records an identical rule as unchanged', async () => {
    const { tx } = client([
      { rows: [{ code: 'cfo' }, { code: 'gm' }] },
      { rows: [{ action: 'approve', creator_role: 'cfo', approver_role: 'gm', enabled: true }] },
    ]);
    const { changes, record } = recorder();
    await applySodRules(tx, [rule()], record, []);
    expect(changes[0]).toMatchObject({ action: 'unchanged' });
  });
});

describe('importing notification quiet hours', () => {
  it('does nothing at all for an empty list', async () => {
    const { tx, query } = client();
    await applyNotificationPrefs(tx, [], recorder().record, []);
    expect(query).not.toHaveBeenCalled();
  });

  it('skips an account this installation does not have', async () => {
    const { tx } = client();
    const { changes, record } = recorder();
    const warnings: string[] = [];
    await applyNotificationPrefs(tx, [pref({ email: 'nobody@example.com' })], record, warnings);
    expect(changes[0]).toMatchObject({ entity: 'notification_prefs', action: 'skipped', detail: { reason: 'unknown account' } });
    expect(warnings[0]).toContain('no such account');
  });

  it('creates, updates and leaves alone, without touching a snooze', async () => {
    const created = client([{ rows: [] }]);
    const a = recorder();
    await applyNotificationPrefs(created.tx, [pref()], a.record, []);
    expect(a.changes[0]).toMatchObject({ action: 'created' });

    const updated = client([{ rows: [{ enabled: false, start_minute: 0, end_minute: 0, time_zone: 'UTC', digest_minutes: 0 }] }]);
    const b = recorder();
    await applyNotificationPrefs(updated.tx, [pref()], b.record, []);
    expect(b.changes[0]).toMatchObject({ action: 'updated' });
    const write = updated.sql.find((q) => /INSERT INTO notification_quiet_hours/.test(q));
    expect(write).toContain('ON CONFLICT (user_id) DO UPDATE');
    expect(write).not.toContain('snooze');

    const same = client([{ rows: [{ enabled: true, start_minute: 1320, end_minute: 420, time_zone: 'Africa/Cairo', digest_minutes: 60 }] }]);
    const c = recorder();
    await applyNotificationPrefs(same.tx, [pref()], c.record, []);
    expect(c.changes[0]).toMatchObject({ action: 'unchanged' });
  });
});
