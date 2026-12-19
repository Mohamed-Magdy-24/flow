import { hasSiteAccess, type Principal } from './authorization.js';

/**
 * A connection bound to a factory is one person's own link to that factory's
 * external company: the owner is the person, the credentials are theirs, and
 * the factory is one they reach. A person who reaches several factories links
 * one connection per factory; nobody links or uses a connection for a factory
 * outside their reach, and nobody uses another person's bound connection —
 * sharing it would mean acting under their external account. An unbound
 * connection (site_id null) is a company connection: it follows its owner and
 * may be shared, as before. No factory is named here; factories are data.
 */

/** A bound connection is a personal link; an unbound one is a company connection. */
export function isPersonalLink(connectionSiteId: string | null): boolean {
  return connectionSiteId !== null;
}

/** A bound connection may be used only by an account that effectively reaches its factory. */
export function mayUseBoundConnection(p: Principal, connectionSiteId: string | null): boolean {
  return connectionSiteId === null || hasSiteAccess(p, connectionSiteId);
}

/**
 * Who may use a bound connection: its owner, and only while they reach its
 * factory. A share never opens it — the credentials are the owner's own
 * external account, so each person links theirs. Unbound connections keep
 * the share rules and answer true here; the share check decides those.
 */
export function boundConnectionUsableBy(p: Principal, ownerId: string | null, connectionSiteId: string | null): boolean {
  if (connectionSiteId === null) return true;
  return ownerId === p.id && hasSiteAccess(p, connectionSiteId);
}

/** A bound connection serves papers of its own factory only; an unbound one serves any paper its user may send. */
export function paperMatchesConnection(connectionSiteId: string | null, paperSiteId: string | null): boolean {
  if (connectionSiteId === null) return true;
  return paperSiteId !== null && paperSiteId === connectionSiteId;
}

/** A mapping on a bound connection may name no factory, or that factory — never another. */
export function mappingMatchesConnection(connectionSiteId: string | null, mappingSiteId: string | null | undefined): boolean {
  if (connectionSiteId === null || !mappingSiteId) return true;
  return mappingSiteId === connectionSiteId;
}

/** A personal link cannot be shared with anyone; a company connection can. */
export function shareMatchesConnection(connectionSiteId: string | null): boolean {
  return connectionSiteId === null;
}

export interface TransferDecision {
  allowed: boolean;
  /** True when a manager moved a paper somebody else holds; written on the transfer row and the audit line. */
  override: boolean;
  reason: 'holder' | 'unrecorded' | 'override' | 'not_holder';
}

/**
 * Who may hand a paper original on: the recorded holder, or — when nobody is
 * recorded yet — anyone the capability allows (the first recording). A
 * manager holding tracking.paper may move another person's paper, and that
 * is recorded as an override, never silently.
 */
export function transferDecision(input: {
  actorId: string;
  holderUserId: string | null;
  managerOverride: boolean;
}): TransferDecision {
  if (input.holderUserId === null) return { allowed: true, override: false, reason: 'unrecorded' };
  if (input.holderUserId === input.actorId) return { allowed: true, override: false, reason: 'holder' };
  if (input.managerOverride) return { allowed: true, override: true, reason: 'override' };
  return { allowed: false, override: false, reason: 'not_holder' };
}
