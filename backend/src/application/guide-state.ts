import type pg from 'pg';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';

/** Which role guides an account still owes a look at, and which it has seen. */
export interface GuideState {
  pendingGuideRoles: string[];
  guideSeenRoles: string[];
}

/**
 * What just changed about one account's access, for guide purposes.
 * `gainedRoles`/`removedRoles` are role codes the account did not hold
 * before / no longer holds. `grantedCapabilities` are capability keys newly
 * allowed by an override; `changedCapabilities` is every key whose override
 * changed either way.
 */
export interface AccessChange {
  gainedRoles?: readonly string[] | undefined;
  removedRoles?: readonly string[] | undefined;
  grantedCapabilities?: readonly string[] | undefined;
  changedCapabilities?: readonly string[] | undefined;
  /** Notify even when nothing above changed (document types / locations gained). */
  alsoNotify?: boolean | undefined;
  /** Extra payload fields for the notification, e.g. the document types granted. */
  payload?: {[key: string]: unknown} | undefined;
}

/**
 * Marks role guides pending and tells the account, inside the caller's
 * transaction, so the grant, the guide state, and the notification commit
 * or roll back together.
 *
 * A gained role's guide becomes pending (and leaves the seen list, so a
 * re-granted role is explained again); a removed role leaves pending, since
 * its guide no longer applies. A newly granted capability makes the guides
 * of the roles the account already holds pending again, because what those
 * roles can do just grew. Deny-only capability changes and role removals
 * notify without making any guide pending.
 *
 * The notification reuses the existing `access_granted` event (so mute
 * preferences and client rendering keep working) and names the change in
 * its payload: `kind` is `role_guide` when a guide became pending, else
 * `access_changed`. A muted account still gets the pending state; only the
 * notification row is suppressed, by the repository's usual mute check.
 */
export async function markGuidesPending(
  tx: pg.PoolClient,
  notifications: NotificationRepository,
  userId: string,
  change: AccessChange,
): Promise<GuideState> {
  const removed = [...new Set(change.removedRoles ?? [])];
  let gained = [...new Set(change.gainedRoles ?? [])].filter((r) => !removed.includes(r));
  const granted = [...new Set(change.grantedCapabilities ?? [])];
  const changed = [...new Set(change.changedCapabilities ?? [])];

  if (gained.length === 0 && granted.length > 0) {
    const held = await tx.query<{ code: string }>(
      'SELECT r.code AS code FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.active ORDER BY r.code',
      [userId],
    );
    gained = held.rows.map((x) => x.code).filter((r) => !removed.includes(r));
  }

  let state: GuideState;
  if (gained.length > 0 || removed.length > 0) {
    const r = await tx.query<{ pending_guide_roles: string[]; guide_seen_roles: string[] }>(
      `UPDATE users SET
         pending_guide_roles = ARRAY(
           SELECT DISTINCT x FROM unnest(pending_guide_roles || $2::text[]) AS x
           WHERE NOT (x = ANY($3::text[])) ORDER BY x),
         guide_seen_roles = ARRAY(
           SELECT x FROM unnest(guide_seen_roles) AS x
           WHERE NOT (x = ANY($2::text[])) ORDER BY x),
         updated_at = now()
       WHERE id = $1
       RETURNING pending_guide_roles, guide_seen_roles`,
      [userId, gained, removed],
    );
    state = { pendingGuideRoles: r.rows[0]?.pending_guide_roles ?? [], guideSeenRoles: r.rows[0]?.guide_seen_roles ?? [] };
  } else {
    const r = await tx.query<{ pending_guide_roles: string[]; guide_seen_roles: string[] }>(
      'SELECT pending_guide_roles, guide_seen_roles FROM users WHERE id = $1',
      [userId],
    );
    state = { pendingGuideRoles: r.rows[0]?.pending_guide_roles ?? [], guideSeenRoles: r.rows[0]?.guide_seen_roles ?? [] };
  }

  if (gained.length > 0 || removed.length > 0 || changed.length > 0 || change.alsoNotify) {
    await notifications.insertMany(tx, [{
      userId,
      documentId: null,
      event: 'access_granted',
      payload: {
        ...change.payload,
        kind: gained.length > 0 ? 'role_guide' : 'access_changed',
        roleCodes: gained,
        removedRoleCodes: removed,
        capabilityKeys: granted.length > 0 ? granted : changed,
        pendingGuideRoles: state.pendingGuideRoles,
      },
    }]);
  }
  return state;
}
