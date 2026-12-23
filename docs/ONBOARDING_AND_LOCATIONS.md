# Onboarding and location terminology

## Onboarding state

Each account carries `onboardingCompletedAt` (migration
`100_user_onboarding.sql`, column `users.onboarding_completed_at`, nullable
`timestamptz`, no backfill):

- `GET /me` exposes `onboardingCompletedAt`: an ISO timestamp, or `null`
  when the account has not finished the first-run onboarding yet. Existing
  accounts start as `null`, so everyone sees the onboarding once.
- `PATCH /me/onboarding` with `{ "completed": true | false }` is
  authenticated and own-account only — there is no user id in the path or
  body, and unknown fields are refused, so nobody can set another person's
  state. `true` stamps the completion time (repeating it keeps the first
  stamp), `false` clears it so the onboarding shows again. The response is
  `{ "onboardingCompletedAt": <ISO timestamp | null> }`. A state change is
  written to the audit log as `update_profile` on the account itself;
  repeating the current state writes nothing.

## Role guides pending on grant

The same migration adds `users.pending_guide_roles` and
`users.guide_seen_roles` (text arrays of role codes, never overlapping).
When access is granted or changed for an account, in the same transaction
as the grant itself:

- A **gained role** makes that role's guide pending (and removes it from
  seen, so a re-granted role is explained again). This covers role
  assignment, access grants that name roles, admin-created accounts, and
  self-registration's claimed role. A **removed role** leaves pending.
- A **newly allowed capability** (per-user override) makes the guides of
  the roles the account already holds pending again, because what those
  roles can do just grew. Deny-only changes (including read-only mode)
  and role removals notify without pending any guide. Re-saving identical
  roles or overrides does neither.
- The account gets one notification per change on the existing
  `access_granted` event (mute preferences keep working; a muted account
  still gets the pending state). The payload names the change:
  `kind: "role_guide" | "access_changed"`, `roleCodes`,
  `removedRoleCodes`, `capabilityKeys`, and the resulting
  `pendingGuideRoles`.

Own-account endpoints (no user id anywhere; unknown fields refused):

- `GET /me` and `GET /me/guides` expose `pendingGuideRoles` and
  `guideSeenRoles`.
- `POST /me/guides/ack` with `{ "roleCodes": ["…"] }` moves each named
  code that is actually pending for the caller to seen, and returns the
  new state. Naming a code that is not pending for the caller changes
  nothing, so it reveals nothing about other accounts. Idempotent; a
  state change is audited as `update_profile`.

## "Locations", not "factories" — wording only

People see **locations** in API messages and documentation. This is a
terminology change only, deliberately not a schema or contract change, for
data safety:

- Database tables and columns keep their names (`sites`, `user_sites`,
  `site_id`, …). Renaming them would risk live data and every query,
  trigger, and migration that names them, for no user benefit.
- API paths keep their names (`/sites`, `/users/:id/sites`, …), and so do
  capability codes (`admin.factories`, `visibility.otherFactories`) and
  request/response field names (`siteId`, `siteIds`). Clients, rules, and
  stored grants already depend on those exact strings.
- Only human-facing text changed: error messages such as "Unknown
  location", "Only a top approver can manage locations", and "No access to
  this location", plus documentation prose.

A location is still whatever the installation created — a factory, an
office, a warehouse. Nothing in the backend names a specific one.
