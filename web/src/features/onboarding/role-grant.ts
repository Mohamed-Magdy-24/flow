import { GUIDE_ENTRIES, type GuideEntry } from './guide-catalog';
import type { Profile } from '../../shared/api/types';

/**
 * Noticing that a person's role grew, and turning the grant into a tutorial.
 *
 * The profile already carries the server's answer — role codes and the
 * effective-capability map — and it refetches while the app is open, so a
 * grant made by an administrator is visible here without a new endpoint.
 * The last seen roles/capabilities are snapshotted per user on this device;
 * anything in the fresh profile that the snapshot does not know is a grant.
 *
 * The first snapshot is a baseline, never a grant: a first login gets the
 * welcome tour, not a "new role" notice for the role they arrived with.
 * A detected grant is kept as pending until the person finishes or dismisses
 * its tutorial, so the notice survives navigation and reloads.
 */
export interface RoleSnapshot {
  roles: string[];
  capabilities: string[];
}

export interface PendingGrant extends RoleSnapshot {
  detectedAt: string;
}

type GrantProfile = Pick<Profile, 'id' | 'roles' | 'effective'> & {
  /** Role guides the server has pending for this account (GET /me). */
  pendingGuideRoles?: string[];
};

const snapshotKey = (userId: string): string => `flow.roleSnapshot.${userId}`;
const pendingKey = (userId: string): string => `flow.roleTutorial.pending.${userId}`;

export function snapshotOf(profile: GrantProfile): RoleSnapshot {
  return {
    roles: [...profile.roles].sort(),
    capabilities: Object.entries(profile.effective ?? {})
      .filter(([, allowed]) => allowed === true)
      .map(([action]) => action)
      .sort(),
  };
}

/** What the fresh profile holds that the snapshot did not. Empty means no grant. */
export function diffGrant(previous: RoleSnapshot, next: RoleSnapshot): RoleSnapshot {
  const knownRoles = new Set(previous.roles);
  const knownCaps = new Set(previous.capabilities);
  const capabilities = next.capabilities.filter((c) => !knownCaps.has(c));
  // A replacement role after losing capabilities (a downgrade such as
  // CFO -> standard user) is not a new grant to announce.
  const heldCaps = new Set(next.capabilities);
  const lostCapability = previous.capabilities.some((c) => !heldCaps.has(c));
  if (lostCapability && capabilities.length === 0) {
    return { roles: [], capabilities: [] };
  }
  return {
    roles: next.roles.filter((r) => !knownRoles.has(r)),
    capabilities,
  };
}

export const isGrant = (g: RoleSnapshot): boolean => g.roles.length > 0 || g.capabilities.length > 0;

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode: the notice simply does not persist across reloads.
  }
}

export function readPendingGrant(userId: string): PendingGrant | null {
  const pending = readJson<PendingGrant>(pendingKey(userId));
  return pending && isGrant(pending) ? pending : null;
}

export function clearPendingGrant(userId: string): void {
  try {
    localStorage.removeItem(pendingKey(userId));
  } catch {
    // Nothing to clear.
  }
}

/**
 * Compares the profile with the stored snapshot, records the new snapshot,
 * and returns the pending grant to announce (a fresh one, or one still
 * waiting from before). Returns null when there is nothing to announce.
 */
export function detectGrant(profile: GrantProfile): PendingGrant | null {
  const next = snapshotOf(profile);
  const previous = readJson<RoleSnapshot>(snapshotKey(profile.id));
  writeJson(snapshotKey(profile.id), next);
  // The server is the authority on pending role guides: it records the grant
  // in the same transaction and notifies on `access_granted`, so the notice
  // appears even on a device that never saw the old role. The local diff adds
  // the capability names the server payload does not carry into /me.
  const serverRoles = profile.pendingGuideRoles ?? [];
  const local = previous ? diffGrant(previous, next) : { roles: [], capabilities: [] };
  const grant: RoleSnapshot = {
    roles: [...new Set([...serverRoles, ...local.roles])].sort(),
    capabilities: local.capabilities,
  };
  if (isGrant(grant)) {
    const existing = readPendingGrant(profile.id);
    const pending: PendingGrant = {
      ...grant,
      detectedAt: existing?.detectedAt ?? new Date().toISOString(),
    };
    writeJson(pendingKey(profile.id), pending);
    return pending;
  }
  // Server says nothing is pending (acknowledged elsewhere): drop the local copy.
  if (profile.pendingGuideRoles !== undefined && serverRoles.length === 0 && previous) {
    clearPendingGrant(profile.id);
    return null;
  }
  return readPendingGrant(profile.id);
}

/**
 * The tutorial for a grant: every Guide entry the new capabilities unlock, in
 * catalogue (setup) order, de-duplicated — the same entries, routes and
 * explanations the Guide shows, walked one screen at a time. A grant that
 * unlocks no catalogue entry (a new role with no new capability, or a
 * capability with no screen of its own) still gets the Guide itself.
 */
export function tutorialEntries(
  grant: RoleSnapshot,
  catalogCapabilities: readonly { key: string; roles: string[] }[] = [],
): GuideEntry[] {
  const granted = new Set(grant.capabilities);
  // A pending role guide names roles, not capabilities: the catalogue the
  // server already sends says which capabilities those roles carry.
  for (const cap of catalogCapabilities) {
    if (cap.roles.some((role) => grant.roles.includes(role))) granted.add(cap.key);
  }
  // No fallback entry any more: the Guide used to point at itself, which he named as wrong. A grant that
  // unlocks no screen still gets the tutorial's own intro, and the Guide is one click away in the sidebar.
  return GUIDE_ENTRIES.filter((e) => e.anyOf.some((action) => granted.has(action)));
}
