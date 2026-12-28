import type pg from 'pg';
import {
  outboundDestinationKey, sodRuleKey,
  type ConfigNotificationPrefs, type ConfigOutboundDestination, type ConfigSodRule,
} from '../domain/configuration-operations.js';
import { DestinationStatus, destinationFromUrl, destinationLabel } from '../domain/approved-destination.js';
import { travelRefs, type RecordChange } from './configuration-travel-refs.js';

/**
 * Operational settings in the configuration file (#59): outbound
 * destinations, separation-of-duties rules and notification quiet hours.
 * Destinations land pending — approval is this installation's decision,
 * never the file's — and an existing row (approved or revoked) is left
 * exactly as it stands, so an import can neither widen nor resurrect
 * outbound access. SoD rules only strengthen. Quiet hours land only for
 * an account this installation has, and never overwrite a snooze.
 */
export async function exportOutboundDestinations(pool: pg.Pool): Promise<ConfigOutboundDestination[]> {
  const r = await pool.query(
    // Automation-webhook destinations stay behind: their base path is the
    // exact webhook address, which can embed a token, and the automation
    // itself travels (secrets stripped) and re-registers pending.
    `SELECT scheme, host, port, base_path, allow_private, purpose
       FROM outbound_destinations WHERE status <> 'revoked' AND purpose <> 'automation_webhook'
      ORDER BY scheme, host, port, base_path`,
  );
  return r.rows.map((x) => ({
    scheme: x.scheme as ConfigOutboundDestination['scheme'],
    host: x.host as string,
    port: x.port as number,
    basePath: x.base_path as string,
    allowPrivate: x.allow_private as boolean,
    purpose: x.purpose as ConfigOutboundDestination['purpose'],
  }));
}

export async function applyOutboundDestinations(
  tx: pg.PoolClient,
  destinations: readonly ConfigOutboundDestination[],
  requestedBy: string,
  record: RecordChange<'outbound_destination'>,
  warnings: string[],
): Promise<void> {
  for (const dest of destinations) {
    const key = outboundDestinationKey(dest);
    // The same judgement a configured address gets: metadata hosts and
    // malformed shapes never enter the registry, even as pending.
    try {
      destinationFromUrl(destinationLabel({ kind: 'registry', status: DestinationStatus.Pending, ...dest }), 'registry', { status: DestinationStatus.Pending });
    } catch {
      warnings.push(`Outbound destination ${key} skipped: this installation refuses that address`);
      record('outbound_destination', key, 'skipped', { reason: 'refused address' });
      continue;
    }
    const landed = await tx.query(
      `INSERT INTO outbound_destinations
         (scheme, host, port, base_path, status, purpose, allow_private, requested_by_user_id, note)
       VALUES ($1, $2, $3, $4, 'pending', $5, $6, $7, $8)
       ON CONFLICT (scheme, host, port, base_path) DO NOTHING RETURNING id`,
      [dest.scheme, dest.host, dest.port, dest.basePath, dest.purpose, dest.allowPrivate, requestedBy,
        'Imported from a configuration file; approve to allow outbound calls.'],
    );
    if (landed.rows.length) {
      record('outbound_destination', key, 'created', { status: DestinationStatus.Pending });
    } else {
      record('outbound_destination', key, 'unchanged');
    }
  }
}

export async function exportSodRules(pool: pg.Pool): Promise<ConfigSodRule[]> {
  const r = await pool.query(
    'SELECT action, creator_role, approver_role, enabled FROM sod_rules ORDER BY action, creator_role, approver_role',
  );
  return r.rows.map((x) => ({
    action: x.action as string,
    creatorRole: x.creator_role as string,
    approverRole: x.approver_role as string,
    enabled: x.enabled as boolean,
  }));
}

export async function applySodRules(
  tx: pg.PoolClient,
  rules: readonly ConfigSodRule[],
  record: RecordChange<'sod_rule'>,
  warnings: string[],
): Promise<void> {
  if (rules.length === 0) return;
  const knownRoles = new Set<string>((await tx.query('SELECT code FROM roles')).rows.map((x) => x.code as string));
  const existing = new Map<string, boolean>(
    (await tx.query('SELECT action, creator_role, approver_role, enabled FROM sod_rules')).rows.map((x) => [
      sodRuleKey({ action: x.action, creatorRole: x.creator_role, approverRole: x.approver_role, enabled: x.enabled }),
      x.enabled as boolean,
    ]),
  );
  for (const rule of rules) {
    const key = sodRuleKey(rule);
    const unknown = [rule.creatorRole, rule.approverRole].find((r) => r !== '*' && !knownRoles.has(r));
    if (unknown) {
      warnings.push(`Separation-of-duties rule ${key} skipped: this installation has no role ${unknown}`);
      record('sod_rule', key, 'skipped', { reason: 'unknown role' });
      continue;
    }
    const current = existing.get(key);
    if (current === undefined) {
      await tx.query(
        'INSERT INTO sod_rules (action, creator_role, approver_role, enabled) VALUES ($1, $2, $3, $4)',
        [rule.action, rule.creatorRole, rule.approverRole, rule.enabled],
      );
      existing.set(key, rule.enabled);
      record('sod_rule', key, 'created', { enabled: rule.enabled });
    } else if (!current && rule.enabled) {
      await tx.query(
        'UPDATE sod_rules SET enabled = true WHERE action = $1 AND creator_role = $2 AND approver_role = $3',
        [rule.action, rule.creatorRole, rule.approverRole],
      );
      existing.set(key, true);
      record('sod_rule', key, 'updated', { enabled: true });
    } else if (current && !rule.enabled) {
      // Strengthen-only: loosening a guard is a local, deliberate act,
      // never something a file does on the way in.
      warnings.push(`Separation-of-duties rule ${key} left enabled: an import cannot disable it`);
      record('sod_rule', key, 'skipped', { reason: 'would weaken' });
    } else {
      record('sod_rule', key, 'unchanged');
    }
  }
}

export async function exportNotificationPrefs(pool: pg.Pool): Promise<ConfigNotificationPrefs[]> {
  const r = await pool.query(
    `SELECT lower(u.email) AS email, q.enabled, q.start_minute, q.end_minute, q.time_zone, q.digest_minutes
       FROM notification_quiet_hours q
       JOIN users u ON u.id = q.user_id AND u.status = 'active'
      WHERE q.enabled OR q.digest_minutes <> 0
      ORDER BY lower(u.email)`,
  );
  return r.rows.map((x) => ({
    email: x.email as string,
    enabled: x.enabled as boolean,
    startMinute: x.start_minute as number,
    endMinute: x.end_minute as number,
    timeZone: x.time_zone as string,
    digestMinutes: (x.digest_minutes ?? 0) as ConfigNotificationPrefs['digestMinutes'],
  }));
}

export async function applyNotificationPrefs(
  tx: pg.PoolClient,
  prefs: readonly ConfigNotificationPrefs[],
  record: RecordChange<'notification_prefs'>,
  warnings: string[],
): Promise<void> {
  if (prefs.length === 0) return;
  const refs = await travelRefs(tx);
  for (const pref of prefs) {
    const userId = refs.userIdByEmail.get(pref.email);
    if (!userId) {
      warnings.push(`Notification preferences for ${pref.email} skipped: this installation has no such account`);
      record('notification_prefs', pref.email, 'skipped', { reason: 'unknown account' });
      continue;
    }
    const before = await tx.query(
      'SELECT enabled, start_minute, end_minute, time_zone, digest_minutes FROM notification_quiet_hours WHERE user_id = $1',
      [userId],
    );
    const row = before.rows[0];
    const same = row && row.enabled === pref.enabled && row.start_minute === pref.startMinute
      && row.end_minute === pref.endMinute && row.time_zone === pref.timeZone
      && (row.digest_minutes ?? 0) === pref.digestMinutes;
    if (same) {
      record('notification_prefs', pref.email, 'unchanged');
      continue;
    }
    // Snooze is transient and stays: only the standing window travels.
    await tx.query(
      `INSERT INTO notification_quiet_hours (user_id, enabled, start_minute, end_minute, time_zone, digest_minutes)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id) DO UPDATE SET enabled = $2, start_minute = $3, end_minute = $4,
         time_zone = $5, digest_minutes = $6, updated_at = now()`,
      [userId, pref.enabled, pref.startMinute, pref.endMinute, pref.timeZone, pref.digestMinutes],
    );
    record('notification_prefs', pref.email, row ? 'updated' : 'created');
  }
}

