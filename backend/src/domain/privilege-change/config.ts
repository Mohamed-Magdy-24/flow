import { capabilityMap } from '../capabilities.js';
import { DiffBuilder, expiryDirection, sameJson } from './shared.js';
import type { Classification, ConfigSnapshot, MakerContext } from './types.js';

/**
 * Configuration import, classified on its privilege projection: accounts and their
 * grants, who may create each paper type, self-payment, who holds each approval
 * stage, and which factories are live. Anything the projection cannot read is
 * unclassifiable and waits; a new factory, department or budget alone is neutral.
 */

const isRecord = (v: unknown): v is {[key: string]: unknown} => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** Reads the projection, or returns null when the shape cannot be trusted. */
export function configSnapshotOf(value: unknown): ConfigSnapshot | null {
  if (!isRecord(value)) return null;
  const { accounts, documentTypes, cycles, factories } = value;
  if (!Array.isArray(accounts) || !Array.isArray(documentTypes) || !Array.isArray(cycles) || !Array.isArray(factories)) return null;
  for (const a of accounts) {
    if (!isRecord(a) || typeof a.email !== 'string' || !isStrings(a.roleCodes) || !isStrings(a.siteCodes) || !isStrings(a.typeCodes)) return null;
    if (!Array.isArray(a.capabilities)) return null;
    for (const c of a.capabilities) {
      if (!isRecord(c) || typeof c.capability !== 'string' || (c.effect !== 'allow' && c.effect !== 'deny')) return null;
      if (!(c.siteCode === null || typeof c.siteCode === 'string')) return null;
      if (!(c.expiresAt === null || typeof c.expiresAt === 'string')) return null;
      if (!(c.department === null || (isRecord(c.department) && typeof c.department.siteCode === 'string' && typeof c.department.nameEn === 'string'))) return null;
    }
  }
  for (const t of documentTypes) {
    if (!isRecord(t) || typeof t.code !== 'string' || typeof t.enabled !== 'boolean' || !isStrings(t.creatorRoles) || typeof t.allowSelfPayment !== 'boolean') return null;
  }
  for (const c of cycles) {
    if (!isRecord(c) || typeof c.code !== 'string' || !Array.isArray(c.steps)) return null;
    for (const s of c.steps) {
      if (!isRecord(s) || typeof s.stepNo !== 'number') return null;
      if (!(s.roleCode === null || typeof s.roleCode === 'string')) return null;
      if (!(s.assigneeEmail === null || typeof s.assigneeEmail === 'string')) return null;
    }
  }
  for (const f of factories) {
    if (!isRecord(f) || typeof f.code !== 'string' || typeof f.active !== 'boolean') return null;
  }
  return value as unknown as ConfigSnapshot;
}

type Account = ConfigSnapshot['accounts'][number];
type Cap = Account['capabilities'][number];
const capKey = (c: Cap): string =>
  `${c.capability}|${c.siteCode ?? ''}|${c.department ? `${c.department.siteCode}/${c.department.nameEn}` : ''}`;

function accountDiff(d: DiffBuilder, maker: MakerContext, before: Account | null, after: Account): void {
  const at = `account:${after.email}`;
  const gains = (entriesBefore: number) =>
    d.entries.slice(entriesBefore).some((e) => e.direction === 'expansion' || e.direction === 'unknown');
  const start = d.entries.length;
  if (!before) {
    const privileged = after.roleCodes.length > 0 || after.siteCodes.length > 0 || after.typeCodes.length > 0 ||
      after.capabilities.some((c) => c.effect === 'allow');
    d.add(at, null, after, privileged ? 'expansion' : 'neutral', privileged ? 'config-import:account-created-with-access' : 'config-import:account-created');
  } else {
    d.sets(`${at}.roleCodes`, before.roleCodes, after.roleCodes, 'config-import:roles');
    d.sets(`${at}.siteCodes`, before.siteCodes, after.siteCodes, 'config-import:sites');
    d.sets(`${at}.typeCodes`, before.typeCodes, after.typeCodes, 'config-import:types');
    const b = new Map(before.capabilities.map((c) => [capKey(c), c]));
    const a = new Map(after.capabilities.map((c) => [capKey(c), c]));
    for (const c of after.capabilities) {
      if (!capabilityMap.get(c.capability)?.enforced) {
        d.add(`${at}.capabilities`, null, c, 'unknown', `config-import:unknown-capability:${c.capability}`);
        continue;
      }
      const old = b.get(capKey(c));
      if (!old) d.add(`${at}.capabilities`, null, c, c.effect === 'allow' ? 'expansion' : 'restrictive', `config-import:capability-${c.effect}-added:${c.capability}`);
      else if (old.effect !== c.effect) d.add(`${at}.capabilities`, old, c, c.effect === 'allow' ? 'expansion' : 'restrictive', `config-import:capability-effect:${c.capability}`);
      else {
        const expiry = expiryDirection(c.effect, old.expiresAt, c.expiresAt);
        if (expiry) d.add(`${at}.capabilities`, old, c, expiry, `config-import:capability-expiry:${c.capability}`);
      }
    }
    for (const c of before.capabilities) {
      if (!a.has(capKey(c))) d.add(`${at}.capabilities`, c, null, c.effect === 'allow' ? 'restrictive' : 'expansion', `config-import:capability-${c.effect}-removed:${c.capability}`);
    }
  }
  if (gains(start) && maker.makerEmail && after.email.toLowerCase() === maker.makerEmail.toLowerCase()) d.selfBenefit = true;
}

export function classifyConfigImport(maker: MakerContext, beforeRaw: unknown, afterRaw: unknown): Classification {
  const d = new DiffBuilder();
  const before = configSnapshotOf(beforeRaw);
  const after = configSnapshotOf(afterRaw);
  if (!before || !after) {
    d.add('config', beforeRaw ?? null, afterRaw ?? null, 'unknown', 'config-import:unreadable-shape');
    return d.finish(maker);
  }
  const beforeAccounts = new Map(before.accounts.map((a) => [a.email.toLowerCase(), a]));
  for (const account of after.accounts) accountDiff(d, maker, beforeAccounts.get(account.email.toLowerCase()) ?? null, account);
  // Accounts absent from the file are left alone by the import, not removed: no diff.

  const beforeTypes = new Map(before.documentTypes.map((t) => [t.code, t]));
  for (const t of after.documentTypes) {
    const old = beforeTypes.get(t.code);
    if (!old) {
      const grants = t.enabled && t.creatorRoles.length > 0;
      d.add(`documentType:${t.code}`, null, t, grants ? 'expansion' : 'neutral', grants ? 'config-import:type-created-creatable' : 'config-import:type-created');
      continue;
    }
    d.sets(`documentType:${t.code}.creatorRoles`, old.creatorRoles, t.creatorRoles, 'config-import:creator-roles');
    d.wideningFlag(`documentType:${t.code}.enabled`, old.enabled, t.enabled, 'config-import:type-enabled');
    // Paying your own paper breaks segregation of duties on the paper itself.
    d.wideningFlag(`documentType:${t.code}.allowSelfPayment`, old.allowSelfPayment, t.allowSelfPayment, 'config-import:self-payment');
  }

  const beforeCycles = new Map(before.cycles.map((c) => [c.code, c]));
  for (const c of after.cycles) {
    const old = beforeCycles.get(c.code);
    if (!old) continue; // A new cycle grants nobody anything until a type points at it.
    const holders = (x: typeof c) => x.steps.map((s) => `${s.stepNo}:${s.roleCode ?? ''}:${s.assigneeEmail ?? ''}`).sort();
    if (!sameJson(holders(old), holders(c))) {
      // Who holds an approval stage changed: neither direction is provable.
      d.add(`cycle:${c.code}.steps`, holders(old), holders(c), 'unknown', 'config-import:stage-holders-changed');
    }
  }

  const beforeFactories = new Map(before.factories.map((f) => [f.code, f]));
  for (const f of after.factories) {
    const old = beforeFactories.get(f.code);
    if (old) d.wideningFlag(`factory:${f.code}.active`, old.active, f.active, 'config-import:factory-active');
  }
  return d.finish(maker);
}
