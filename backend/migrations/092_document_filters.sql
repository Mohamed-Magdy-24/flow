-- 092: document filters grow up. The list can now be narrowed by creation day, amount,
-- creator, current handler and factory, and a saved filter can be edited, renamed and
-- shared. Sharing mirrors integration shares (084): one named person, one role, or one
-- factory, explicit and revocable. A share lets the recipient apply the filter; it grants
-- no document access of its own, so the list's own visibility rules still decide what
-- the applied filter returns.

ALTER TABLE saved_filters ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS saved_filter_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  saved_filter_id uuid NOT NULL REFERENCES saved_filters(id) ON DELETE CASCADE,
  subject_kind text NOT NULL CHECK (subject_kind IN ('user', 'role', 'site')),
  subject_user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  subject_role text,
  subject_site_id uuid REFERENCES sites(id) ON DELETE CASCADE,
  shared_by_user_id uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by_user_id uuid REFERENCES users(id),
  CONSTRAINT saved_filter_shares_one_subject CHECK (
    (subject_kind = 'user' AND subject_user_id IS NOT NULL AND subject_role IS NULL AND subject_site_id IS NULL)
    OR (subject_kind = 'role' AND subject_role IS NOT NULL AND subject_user_id IS NULL AND subject_site_id IS NULL)
    OR (subject_kind = 'site' AND subject_site_id IS NOT NULL AND subject_user_id IS NULL AND subject_role IS NULL)
  )
);

-- The same person, role or factory is shared with once: sharing again is not a second grant.
CREATE UNIQUE INDEX IF NOT EXISTS saved_filter_shares_active_idx ON saved_filter_shares (
  saved_filter_id,
  subject_kind,
  COALESCE(subject_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
  COALESCE(subject_role, ''),
  COALESCE(subject_site_id, '00000000-0000-0000-0000-000000000000'::uuid)
) WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS saved_filter_shares_user_idx ON saved_filter_shares (subject_user_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS saved_filter_shares_role_idx ON saved_filter_shares (subject_role) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS saved_filter_shares_site_idx ON saved_filter_shares (subject_site_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS saved_filter_shares_filter_idx ON saved_filter_shares (saved_filter_id) WHERE revoked_at IS NULL;

-- The new list filters read these columns; the existing indexes cover creator and
-- factory+status+recency, but not a creation-day range or an amount range on their own.
-- Plain CREATE INDEX: it blocks writes to documents while it builds, so run it in a
-- quiet window (the same note migration 034 carries).
CREATE INDEX IF NOT EXISTS documents_created_idx ON documents (created_at DESC, id);
CREATE INDEX IF NOT EXISTS documents_site_created_idx ON documents (site_id, created_at DESC, id);
CREATE INDEX IF NOT EXISTS documents_amount_idx ON documents (amount) WHERE amount IS NOT NULL;
