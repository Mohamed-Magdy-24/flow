import { capabilityDecision } from './capabilities.js';
import { compareRules, type Rule } from './rules/rule.js';
import type { Principal } from './authorization.js';

/**
 * The factories a principal may reach, as one typed value.
 *
 * - `all`: every factory, including ones created later.
 * - `allExcept`: every factory except the named ones. This is what a global
 *   allow (a CFO/GM/Administrator role, or a global visibility grant) plus a
 *   factory-scoped deny produces; it cannot be written as a list of ids
 *   without reading the sites table, so it is carried as exclusions and
 *   resolved only where a query needs concrete ids.
 * - `sites`: exactly these factories.
 */
export type SiteScope =
  | { kind: 'all' }
  | { kind: 'allExcept'; excludedIds: readonly string[] }
  | { kind: 'sites'; ids: readonly string[] };

/** The two actions that put a factory in reach: assignment, and seeing other factories. */
const SITE_ACTIONS = ['factory.access', 'visibility.otherFactories'] as const;

const NO_PAPER_STATUS = '';

export interface SiteDecision {
  readonly allowed: boolean;
  /** The rule that decided, when one did. A deny here is a deny that wins. */
  readonly decidedBy: Rule | null;
}

/**
 * Whether one factory is in reach, decided by every live rule about reaching
 * factories — both actions together, in the one documented order
 * (hard deny first, then subject, condition, resource narrowness, action,
 * deny-over-allow at equal specificity, priority, code; see compareRules).
 *
 * Pooling both actions is what makes a deny win: a factory-scoped
 * `visibility.otherFactories` deny beats the assignment allow for that same
 * factory (equal specificity, deny first) and beats a global role allow
 * (narrower resource), while a *global* visibility deny does not remove the
 * account's own factory, whose assignment allow names that factory and is
 * therefore the narrower rule. Expired rules never match and a rule whose
 * condition does not hold for this factory never matches; both fall out of
 * the evaluator, which is given the factory as the paper's factory so a
 * `paper.factory` condition can decide.
 */
export function siteDecision(p: Principal, siteId: string, now = new Date().toISOString()): SiteDecision {
  // No paper stands behind a site decision, so its status is the empty
  // sentinel that matches no status condition a rule can name.
  const paper = {
    id: '', siteId, departmentId: null, documentTypeId: '', status: NO_PAPER_STATUS, creatorId: '', amount: null, stepNo: null,
  };
  const matched: Rule[] = [];
  for (const action of SITE_ACTIONS) {
    matched.push(...capabilityDecision(p, action, siteId, now, paper).hits.map((h) => h.rule));
  }
  const hard = matched.filter((r) => r.hardDeny).sort(compareRules);
  const winner = hard[0] ?? matched.filter((r) => !r.hardDeny).sort(compareRules)[0] ?? null;
  return { allowed: winner?.effect === 'allow', decidedBy: winner };
}

/** Every factory a rule about reach names, plus the account's own factories. */
function candidateSiteIds(p: Principal): string[] {
  const ids = new Set<string>(p.siteIds);
  for (const r of p.rules) {
    if (r.action !== '*' && !(SITE_ACTIONS as readonly string[]).includes(r.action)) continue;
    if ((r.resource.kind === 'factory' || r.resource.kind === 'route') && r.resource.siteId) ids.add(r.resource.siteId);
  }
  return [...ids];
}

/** A factory id no rule names and the account is not assigned to: the open-ended baseline. */
const UNNAMED_SITE = '\u0000unnamed-factory';

/**
 * The principal's site scope. The baseline question — may they reach a factory
 * no rule names? — separates the open-ended scopes (`all` / `allExcept`) from
 * an enumerated list. A global deny that defeats the global allow makes the
 * baseline answer no, so the scope collapses to the named factories that are
 * still allowed (typically the account's own).
 */
export function siteScope(p: Principal, now = new Date().toISOString()): SiteScope {
  const candidates = candidateSiteIds(p);
  if (siteDecision(p, UNNAMED_SITE, now).allowed) {
    const excludedIds = candidates.filter((id) => !siteDecision(p, id, now).allowed);
    return excludedIds.length === 0 ? { kind: 'all' } : { kind: 'allExcept', excludedIds };
  }
  return { kind: 'sites', ids: candidates.filter((id) => siteDecision(p, id, now).allowed) };
}

/**
 * Named factories a deny actually decides against this principal. Surfaces
 * that can reach a paper by another route (a managed department, a stage
 * grant) use this to keep a denied factory's papers out anyway.
 */
export function deniedSiteIds(p: Principal, now = new Date().toISOString()): readonly string[] {
  return candidateSiteIds(p).filter((id) => siteDecision(p, id, now).decidedBy?.effect === 'deny');
}

/**
 * Legacy list shape, kept only so old callers fail closed: `allExcept` has no
 * list form, so it answers the empty list rather than `'all'`. New code takes
 * the typed {@link SiteScope} from {@link siteScope}.
 */
export function visibleSiteIds(p: Principal): readonly string[] | 'all' {
  const scope = siteScope(p);
  return scope.kind === 'all' ? 'all' : scope.kind === 'sites' ? scope.ids : [];
}

/** A null site is a company-wide row, not a factory's row: every scope reaches it. */
export function scopeAllowsSite(scope: SiteScope, siteId: string | null | undefined): boolean {
  if (!siteId) return true;
  switch (scope.kind) {
    case 'all': return true;
    case 'allExcept': return !scope.excludedIds.includes(siteId);
    case 'sites': return scope.ids.includes(siteId);
  }
}

/** The enumerated ids, for surfaces that add to or intersect with the account's own factories. Empty when open-ended. */
export function scopeIds(scope: SiteScope): readonly string[] {
  return scope.kind === 'sites' ? scope.ids : [];
}

export function scopeExcludedIds(scope: SiteScope): readonly string[] {
  return scope.kind === 'allExcept' ? scope.excludedIds : [];
}

/** Null when the scope is open-ended and a query must not enumerate it. */
export function scopeSiteIdsOrNull(scope: SiteScope): readonly string[] | null {
  return scope.kind === 'sites' ? scope.ids : null;
}

/** Concrete ids for a scope, given every factory id there is. */
export function resolveScopeIds(scope: SiteScope, allSiteIds: readonly string[]): string[] {
  return scope.kind === 'sites' ? [...scope.ids] : allSiteIds.filter((id) => scopeAllowsSite(scope, id));
}

interface SiteIdSource {
  query(text: string): Promise<{ rows: { id: string }[] }>;
}

/**
 * Concrete ids for a scope, reading the sites table only for the open-ended
 * scopes. Null means unrestricted (`all`): a query written as
 * `($1::bool OR site_id = ANY($2::uuid[]))` takes `[resolved === null, resolved ?? []]`.
 */
export async function resolveScopeSiteIds(db: SiteIdSource, scope: SiteScope): Promise<string[] | null> {
  if (scope.kind === 'all') return null;
  if (scope.kind === 'sites') return [...scope.ids];
  const r = await db.query('SELECT id FROM sites');
  return resolveScopeIds(scope, r.rows.map((x) => x.id));
}
