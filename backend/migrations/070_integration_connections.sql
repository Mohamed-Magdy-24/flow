-- A connection to an outside system belongs to one person, not to the installation.
-- Numbered 070: 066 and 067 landed with the integration field and pull-source work, 068 is the rules
-- model, 069 is ETA e-invoicing.
--
-- Before this migration an integration was installation-wide: one NAV endpoint and one ETA endpoint
-- served everybody, so every paper that came in or went out travelled on the same account. That is not
-- how the company works: two accountants have two ETA accounts, and the person who connected theirs is
-- the person whose credentials are behind it.
--
-- So: every connection, and every endpoint and token under it, names the account it belongs to and
-- optionally the factory it was connected for. Nothing is shared unless its owner shares it, and the
-- share is a row that can be revoked. Every use of a connection is written on the call itself, with who
-- used it and whose connection it was, because that is the line an auditor asks for.

ALTER TABLE integrations ADD COLUMN owner_user_id uuid REFERENCES users(id);
-- A factory-scoped connection belongs to one factory; an empty site_id means it follows the person.
ALTER TABLE integrations ADD COLUMN revoked_at timestamptz;
-- The reason a connection stopped: owner_revoked, admin_revoked, account_suspended, account_deleted.
ALTER TABLE integrations ADD COLUMN revoked_reason text;
ALTER TABLE integrations ADD COLUMN revoked_by_user_id uuid REFERENCES users(id);
-- What the owner's last test or last real call said. An administrator reads this and nothing else.
ALTER TABLE integrations ADD COLUMN health_state text NOT NULL DEFAULT 'unknown'
  CHECK (health_state IN ('unknown', 'healthy', 'unhealthy'));
ALTER TABLE integrations ADD COLUMN health_checked_at timestamptz;
ALTER TABLE integrations ADD COLUMN health_error text;

ALTER TABLE integration_endpoints ADD COLUMN owner_user_id uuid REFERENCES users(id);
ALTER TABLE integration_tokens ADD COLUMN owner_user_id uuid REFERENCES users(id);

-- Two accountants have two ETA accounts, so a code is unique for one person, not for the installation.
ALTER TABLE integrations DROP CONSTRAINT integrations_code_key;
CREATE UNIQUE INDEX integrations_owner_code_idx ON integrations (COALESCE(owner_user_id, '00000000-0000-0000-0000-000000000000'::uuid), code) WHERE revoked_at IS NULL;

-- A connection that existed before this migration was the installation's. It is given to the
-- installation's first administrator, the account that set the installation up, so that no connection
-- stays shared by default. Where no administrator exists the owner stays empty: such a connection is
-- visible to administrators as unowned and is used by nobody.
UPDATE integrations i
SET owner_user_id = (
  SELECT u.id
  FROM users u
  JOIN user_roles ur ON ur.user_id = u.id
  JOIN roles r ON r.id = ur.role_id
  WHERE r.code = 'administrator' AND u.status = 'active'
  ORDER BY u.created_at, u.id
  LIMIT 1
)
WHERE i.owner_user_id IS NULL;

UPDATE integration_endpoints e SET owner_user_id = i.owner_user_id
FROM integrations i WHERE i.id = e.integration_id AND e.owner_user_id IS NULL;
UPDATE integration_tokens t SET owner_user_id = i.owner_user_id
FROM integrations i WHERE i.id = t.integration_id AND t.owner_user_id IS NULL;

-- Sharing is explicit and revocable: one named person, one role, or one factory.
CREATE TABLE integration_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  subject_kind text NOT NULL CHECK (subject_kind IN ('user', 'role', 'site')),
  subject_user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  subject_role text,
  subject_site_id uuid REFERENCES sites(id) ON DELETE CASCADE,
  shared_by_user_id uuid NOT NULL REFERENCES users(id),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by_user_id uuid REFERENCES users(id),
  CONSTRAINT integration_shares_one_subject CHECK (
    (subject_kind = 'user' AND subject_user_id IS NOT NULL AND subject_role IS NULL AND subject_site_id IS NULL)
    OR (subject_kind = 'role' AND subject_role IS NOT NULL AND subject_user_id IS NULL AND subject_site_id IS NULL)
    OR (subject_kind = 'site' AND subject_site_id IS NOT NULL AND subject_user_id IS NULL AND subject_role IS NULL)
  )
);

-- The same person, role or factory is shared with once: sharing again is not a second grant.
CREATE UNIQUE INDEX integration_shares_active_idx ON integration_shares (
  integration_id,
  subject_kind,
  COALESCE(subject_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
  COALESCE(subject_role, ''),
  COALESCE(subject_site_id, '00000000-0000-0000-0000-000000000000'::uuid)
) WHERE revoked_at IS NULL;

CREATE INDEX integration_shares_user_idx ON integration_shares (subject_user_id) WHERE revoked_at IS NULL;
CREATE INDEX integration_shares_role_idx ON integration_shares (subject_role) WHERE revoked_at IS NULL;
CREATE INDEX integration_shares_site_idx ON integration_shares (subject_site_id) WHERE revoked_at IS NULL;
CREATE INDEX integrations_owner_idx ON integrations (owner_user_id);

-- Every use of a connection: who used it, whose connection it was, how they reached it (their own, or a
-- share), what it was for, and how it ended. A revoked share or a revoked connection turns the calls
-- still waiting into dead letters that say which of the two stopped them.
ALTER TABLE integration_calls ADD COLUMN actor_user_id uuid REFERENCES users(id);
ALTER TABLE integration_calls ADD COLUMN owner_user_id uuid REFERENCES users(id);
ALTER TABLE integration_calls ADD COLUMN share_id uuid REFERENCES integration_shares(id) ON DELETE SET NULL;

UPDATE integration_calls c SET owner_user_id = i.owner_user_id
FROM integrations i WHERE i.id = c.integration_id AND c.owner_user_id IS NULL;

CREATE INDEX integration_calls_actor_idx ON integration_calls (actor_user_id, created_at DESC);
CREATE INDEX integration_calls_owner_idx ON integration_calls (owner_user_id, created_at DESC);

-- A pull source carries its own sealed secret, so it names its owner like every other row that holds
-- one. The table arrives with 067, which may or may not be in the tree this runs on.
DO $$
BEGIN
  IF to_regclass('public.integration_sources') IS NOT NULL THEN
    ALTER TABLE integration_sources ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES users(id);
    UPDATE integration_sources s SET owner_user_id = i.owner_user_id
    FROM integrations i WHERE i.id = s.integration_id AND s.owner_user_id IS NULL;
  END IF;
END $$;
