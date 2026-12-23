-- 100: when each account finished the first-run onboarding, if it has.
--
-- Nullable with no default and no backfill: NULL means "not completed yet",
-- which is the truth for every existing account, so each person sees the
-- onboarding once and PATCH /me/onboarding stamps the moment they finish
-- (or clears it when they ask to see it again). Adding a nullable column
-- rewrites no rows and takes only a brief metadata lock, so this is safe on
-- a live table of any size. No index: the column is only ever read and
-- written by primary key (the signed-in account's own row).
ALTER TABLE users ADD COLUMN onboarding_completed_at timestamptz;

-- Role guides: when a role (or a capability) is granted, that role's guide
-- becomes pending for the account until the account acknowledges it, which
-- moves the code from pending to seen. Role codes are catalogue data, so
-- these are plain text arrays with no foreign key to keep in step; a code
-- only ever enters pending when the account actually gains that role (or a
-- capability while holding it), and leaves pending when the role is taken
-- away or the guide is acknowledged. The two arrays never overlap, and the
-- cap keeps a runaway writer from growing the row without bound. Existing
-- accounts start empty: their first guide is the onboarding above, and only
-- a later grant makes a role guide pending.
ALTER TABLE users
  ADD COLUMN pending_guide_roles text[] NOT NULL DEFAULT '{}',
  ADD COLUMN guide_seen_roles text[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT users_guide_roles_disjoint CHECK (NOT (pending_guide_roles && guide_seen_roles)),
  ADD CONSTRAINT users_guide_roles_bounded CHECK (cardinality(pending_guide_roles) <= 100 AND cardinality(guide_seen_roles) <= 100);
