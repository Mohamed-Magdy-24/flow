import { invalid } from '../shared/errors.js';
import type { Principal } from './authorization.js';
import { evaluateRules, type AccessDecision } from './rules/evaluate.js';

/**
 * Paper permissions: the rights that decide who may create a paper in a factory, send the paper
 * original from one factory to another, receive it there, and print it. Each right is a row per
 * person, per factory (a route right also names the factory the paper goes to). The same list of
 * kinds is seeded in paper_permission_kinds (migration 049), so the access screen, the API and the
 * enforcement read one catalog; an integration test keeps the two in step.
 */
export const PAPER_PERMISSION = {
  create: 'papers.create',
  receive: 'papers.receive',
  print: 'papers.print',
  send: 'papers.send',
} as const;

export type PaperPermissionKey = (typeof PAPER_PERMISSION)[keyof typeof PAPER_PERMISSION];

/** A right held at one factory ("site") or on the route from one factory to another ("route"). */
export type PaperDirection = 'site' | 'route';

export interface PaperPermissionKind {
  readonly code: string;
  readonly direction: PaperDirection;
  readonly position: number;
}

/** One right a person holds. A site right has no counterpart; a route right names its destination. */
export interface PaperGrant {
  readonly permission: string;
  readonly siteId: string;
  readonly counterpartSiteId: string | null;
}

export const PAPER_PERMISSION_KINDS: readonly PaperPermissionKind[] = [
  { code: PAPER_PERMISSION.create, direction: 'site', position: 10 },
  { code: PAPER_PERMISSION.receive, direction: 'site', position: 20 },
  { code: PAPER_PERMISSION.print, direction: 'site', position: 30 },
  { code: PAPER_PERMISSION.send, direction: 'route', position: 40 },
];

/**
 * Granting a factory to an account also grants these rights there, unless the caller names the
 * paper rights explicitly. It keeps the rule the system had before the rights were configurable
 * (a factory and a document type were enough to create, and everyone could take a paper out),
 * so adding a factory never silently takes an ability away.
 */
export const DEFAULT_SITE_RIGHTS: readonly PaperPermissionKey[] = [PAPER_PERMISSION.create, PAPER_PERMISSION.print];

export function directionOf(permission: string): PaperDirection | null {
  return PAPER_PERMISSION_KINDS.find((k) => k.code === permission)?.direction ?? null;
}

/** The decision behind a paper right, with the rule that produced it. */
export function paperRightDecision(
  p: Principal,
  permission: PaperPermissionKey,
  siteId: string,
  counterpartSiteId: string | null = null,
  now = new Date().toISOString(),
): AccessDecision {
  return evaluateRules(p, { action: permission, resource: { siteId, counterpartSiteId }, now }, p.rules);
}

/** Does this account hold the right at that factory, on that route? */
export function holdsPaperRight(
  p: Principal,
  permission: PaperPermissionKey,
  siteId: string,
  counterpartSiteId: string | null = null,
): boolean {
  return paperRightDecision(p, permission, siteId, counterpartSiteId).allowed;
}

/** The factories a paper can be sent on to from this one: the routes a rule gives the account. */
export function paperRouteTargets(p: Principal, fromSiteId: string): string[] {
  const targets = (p.rules)
    .filter(
      (r) =>
        r.subject.kind === 'person' &&
        r.action === PAPER_PERMISSION.send &&
        r.effect === 'allow' &&
        r.resource.kind === 'route' &&
        r.resource.siteId === fromSiteId &&
        r.resource.counterpartSiteId !== null,
    )
    .map((r) => r.resource.counterpartSiteId as string);
  return [...new Set(targets)];
}

/** A right as the access screen sends it: the counterpart is optional on a site right. */
export interface PaperGrantInput {
  permission: string;
  siteId: string;
  counterpartSiteId?: string | null | undefined;
}

/**
 * Checks one submitted grant list and returns it in stored shape, without duplicates.
 * A site right never carries a destination; a route right always names one, and never its own factory.
 */
export function normaliseGrants(input: readonly PaperGrantInput[]): PaperGrant[] {
  const seen = new Set<string>();
  const out: PaperGrant[] = [];
  for (const g of input) {
    const direction = directionOf(g.permission);
    if (!direction) throw invalid('Unknown paper permission', { grants: 'unknown' });
    const counterpart = g.counterpartSiteId ?? null;
    if (direction === 'site' && counterpart !== null) throw invalid('That right is held at one factory', { grants: 'direction' });
    if (direction === 'route' && counterpart === null) throw invalid('Sending needs the factory the paper goes to', { grants: 'direction' });
    if (counterpart !== null && counterpart === g.siteId) throw invalid('A paper cannot be sent to the factory it is already at', { grants: 'same' });
    const key = `${g.permission}|${g.siteId}|${counterpart ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ permission: g.permission, siteId: g.siteId, counterpartSiteId: counterpart });
  }
  return out;
}
