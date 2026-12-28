import { z } from 'zod';
import { normalizeEmail } from './identity-text.js';

/**
 * Automations in the configuration file (#59): a workflow travels as its
 * names, its factory code, its owner/acting emails and its definition with
 * every installation-local id rewritten to a natural key (`user:<email>`,
 * `site:<code>`, `workflow:<nameEn>`), because uuids mean nothing in the
 * installation the file is read into. Webhook secrets and header values
 * never travel: the file carries the header names only, and the import
 * warns that they must be entered again before publishing. An imported
 * automation is always paused with a draft version; nothing in a file can
 * switch an automation live.
 */
export const configAutomation = z
  .object({
    nameEn: z.string().trim().min(1).max(120),
    nameAr: z.string().trim().min(1).max(120),
    siteCode: z.string().regex(/^[A-Z0-9]{1,8}$/).nullable(),
    ownerEmail: z.string().trim().toLowerCase().email().max(254).transform(normalizeEmail),
    actingEmail: z.string().trim().toLowerCase().email().max(254).transform(normalizeEmail),
    /** The state it held where it was exported; import always lands paused. */
    status: z.enum(['draft', 'live', 'paused']),
    /** Header names whose values were stripped and must be re-entered. */
    strippedHeaders: z.array(z.string().max(80)).max(50).default([]),
    definition: z.unknown(),
  })
  .strict();

export type ConfigAutomation = z.infer<typeof configAutomation>;

export interface AutomationRefMaps {
  users: ReadonlyMap<string, string>;
  sites: ReadonlyMap<string, string>;
  workflows: ReadonlyMap<string, string>;
}

const USER_FIELDS = new Set(['creatorId', 'userId', 'toUserId']);
type Json = { [key: string]: unknown };

const isRecord = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Rewrites ids to natural keys and strips webhook secrets for export. */
export function exportAutomationDefinition(
  definition: unknown,
  maps: AutomationRefMaps,
): { definition: unknown; strippedHeaders: string[] } {
  const stripped = new Set<string>();
  const clone = JSON.parse(JSON.stringify(definition ?? null)) as unknown;
  const walk = (value: unknown, key: string | null): unknown => {
    if (typeof value === 'string') {
      if (key === 'siteId' && maps.sites.has(value)) return `site:${maps.sites.get(value)}`;
      if (key !== null && USER_FIELDS.has(key) && maps.users.has(value)) return `user:${maps.users.get(value)}`;
      if (key === 'workflowId' && maps.workflows.has(value)) return `workflow:${maps.workflows.get(value)}`;
      // A condition comparing paper.creatorId/siteId carries the uuid as a value.
      if (maps.users.has(value)) return `user:${maps.users.get(value)}`;
      if (maps.sites.has(value)) return `site:${maps.sites.get(value)}`;
      return value;
    }
    if (Array.isArray(value)) return value.map((item) => walk(item, null));
    if (!isRecord(value)) return value;
    const out: Json = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === 'secret' || k === 'headersCipher') {
        if (v !== null && v !== undefined && v !== '') stripped.add(k === 'secret' ? '(secret)' : '(sealed headers)');
        out[k] = null;
      } else if (k === 'headers' && isRecord(v)) {
        for (const name of Object.keys(v)) stripped.add(name);
        out[k] = {};
      } else {
        out[k] = walk(v, k);
      }
    }
    return out;
  };
  return { definition: walk(clone, null), strippedHeaders: [...stripped].sort() };
}

/** Rewrites natural keys back to this installation's ids; unresolved refs are named. */
export function importAutomationDefinition(
  definition: unknown,
  maps: AutomationRefMaps,
): { definition: unknown; unresolved: string[] } {
  const unresolved = new Set<string>();
  const clone = JSON.parse(JSON.stringify(definition ?? null)) as unknown;
  const resolve = (value: string): string => {
    const match = /^(user|site|workflow):(.+)$/.exec(value);
    if (!match) return value;
    const table = match[1] === 'user' ? maps.users : match[1] === 'site' ? maps.sites : maps.workflows;
    const id = table.get(match[2]!);
    if (!id) {
      unresolved.add(value);
      return value;
    }
    return id;
  };
  const walk = (value: unknown): unknown => {
    if (typeof value === 'string') return resolve(value);
    if (Array.isArray(value)) return value.map(walk);
    if (!isRecord(value)) return value;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v)]));
  };
  return { definition: walk(clone), unresolved: [...unresolved].sort() };
}
