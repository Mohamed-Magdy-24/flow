import type pg from 'pg';
import { CAPABILITIES } from '../capabilities.js';
import { ACTIONS } from './actions.js';

/**
 * The two ways the catalog and the rules drift apart, both of which fail quietly at runtime: a
 * capability the catalog holds with no rule at all (a right nobody can be given, refused to
 * everyone with "no matching rule", which reads like the person did something wrong), and a rule
 * naming an action the catalog does not know (a rule that can never match anything).
 */
export interface CapabilityCoverage {
  /** Capabilities in the catalog with no rule row anywhere. */
  readonly missing: string[];
  /** Actions named by a rule that the catalog does not know. */
  readonly unknown: string[];
}

export function capabilityCoverage(ruleActions: readonly string[]): CapabilityCoverage {
  const present = new Set(ruleActions);
  const known = new Set(ACTIONS.map((a) => a.code));
  return {
    missing: CAPABILITIES.map((c) => c.key as string).filter((key) => !present.has(key)),
    unknown: [...present].filter((action) => action !== '*' && !known.has(action)).sort(),
  };
}

/**
 * The boot check: read every action a rule names and refuse to start when the catalog and the
 * rules disagree. A test runs on a branch; this runs on the machine the person is using, which is
 * where a capability with no rules becomes a dead button.
 */
export async function assertCapabilityCoverage(pool: pg.Pool): Promise<void> {
  const r = await pool.query<{ action: string }>('SELECT DISTINCT action FROM access_rules');
  const { missing, unknown } = capabilityCoverage(r.rows.map((x) => x.action));
  if (missing.length === 0 && unknown.length === 0) return;
  const parts: string[] = [];
  if (missing.length) parts.push(`no rule exists for ${missing.length} capabilit${missing.length === 1 ? 'y' : 'ies'}: ${missing.join(', ')}`);
  if (unknown.length) parts.push(`a rule names ${unknown.length} action${unknown.length === 1 ? '' : 's'} the catalog does not know: ${unknown.join(', ')}`);
  throw new Error(`The rules and the capability catalog disagree, so the server will not start - ${parts.join('; ')}. Add the missing rules in the migration that adds the capability, and remove or rename the rules that name nothing.`);
}
