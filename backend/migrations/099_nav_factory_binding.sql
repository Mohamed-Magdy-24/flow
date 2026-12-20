-- 099: a factory-bound connection is one person's own link to that factory's
-- external company, and a paper hand-over names accounts, not free text.
--
-- integrations.site_id was a label: a connection bound to one factory could be
-- shared with another, carry a mapping raising another factory's papers, and
-- push another factory's paper through the owner's external account. Each
-- person links their own external account per factory they reach, so a bound
-- connection is personal and cannot be shared at all. The services refuse
-- each crossing; the triggers below refuse them at the row, so no other
-- writer can cross either. Factories are data: no factory is named here.
--
-- document_paper.holder was a name somebody typed, so "only the holder hands
-- the paper on" could not be checked and the trail never showed a transfer.
-- holder_user_id is the holder as an account; paper_transfers is the timeline.

ALTER TABLE document_paper ADD COLUMN holder_user_id uuid REFERENCES users(id);

-- Backfill only where the typed name is exactly one active account: an
-- ambiguous name stays free text rather than guessing a holder.
-- The paper's document is matched in WHERE, not in a FROM join: Postgres
-- refuses a reference to the update target (dp) inside a FROM-clause join.
UPDATE document_paper dp
SET holder_user_id = u.id
FROM users u, documents doc
WHERE doc.id = dp.document_id
  AND dp.holder IS NOT NULL AND dp.holder_user_id IS NULL
  AND u.full_name = dp.holder AND u.status = 'active'
  -- The holder must reach the paper's own factory; a same-named account in
  -- another factory is not this paper's holder.
  AND (EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = doc.site_id)
    OR EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                WHERE ur.user_id = u.id AND r.all_sites))
  AND (SELECT count(*) FROM users u2 WHERE u2.full_name = dp.holder AND u2.status = 'active'
        AND (EXISTS (SELECT 1 FROM user_sites us2 WHERE us2.user_id = u2.id AND us2.site_id = doc.site_id)
          OR EXISTS (SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.id = ur2.role_id
                      WHERE ur2.user_id = u2.id AND r2.all_sites))) = 1;

CREATE TABLE paper_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  from_user_id uuid REFERENCES users(id),
  to_user_id uuid NOT NULL REFERENCES users(id),
  actor_id uuid NOT NULL REFERENCES users(id),
  override boolean NOT NULL DEFAULT false,
  site_id uuid NOT NULL REFERENCES sites(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX paper_transfers_document_idx ON paper_transfers (document_id, created_at);
CREATE INDEX paper_transfers_to_idx ON paper_transfers (to_user_id, created_at DESC);
CREATE INDEX document_paper_holder_idx ON document_paper (holder_user_id) WHERE holder_user_id IS NOT NULL;
-- The dispatchers claim due calls by (direction/event, state, next_attempt_at)
-- and the binding checks read connections by factory+owner.
-- Named apart from 060's integration_calls_due_idx (state, next_attempt_at),
-- which stays for state-only reads; this one serves the direction-first claim.
CREATE INDEX integration_calls_direction_due_idx ON integration_calls (direction, state, next_attempt_at, created_at)
  WHERE state IN ('pending', 'failed');
CREATE INDEX integrations_site_owner_idx ON integrations (site_id, owner_user_id) WHERE site_id IS NOT NULL AND revoked_at IS NULL;

-- A bound connection is a personal link: it cannot be shared with a person,
-- a role or a factory. The credentials are the owner's own external account;
-- each person links theirs.
CREATE OR REPLACE FUNCTION integration_share_factory_binding() RETURNS trigger AS $$
DECLARE bound uuid;
BEGIN
  IF NEW.revoked_at IS NULL THEN
    SELECT site_id INTO bound FROM integrations WHERE id = NEW.integration_id FOR SHARE;
    IF bound IS NOT NULL THEN
      RAISE EXCEPTION 'a factory-bound connection is a personal link and cannot be shared' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

-- Shares written before the binding existed stop here, and calls still
-- waiting on them die with the reason, rather than travelling on another
-- person's external account.
UPDATE integration_calls c
SET state = 'dead', next_attempt_at = NULL, updated_at = now(), error = 'share_revoked'
FROM integration_shares s
JOIN integrations i ON i.id = s.integration_id
WHERE c.share_id = s.id AND s.revoked_at IS NULL AND i.site_id IS NOT NULL
  AND c.direction = 'outbound' AND c.state IN ('pending', 'failed');

UPDATE integration_shares s
SET revoked_at = now()
FROM integrations i
WHERE i.id = s.integration_id AND i.site_id IS NOT NULL AND s.revoked_at IS NULL;

CREATE TRIGGER integration_shares_factory_binding
  BEFORE INSERT OR UPDATE ON integration_shares
  FOR EACH ROW EXECUTE FUNCTION integration_share_factory_binding();

-- A mapping on a bound connection names no factory, or that factory.
CREATE OR REPLACE FUNCTION integration_mapping_factory_binding() RETURNS trigger AS $$
DECLARE bound uuid;
BEGIN
  SELECT site_id INTO bound FROM integrations WHERE id = NEW.integration_id FOR SHARE;
  IF bound IS NOT NULL AND NEW.site_id IS NOT NULL AND NEW.site_id IS DISTINCT FROM bound THEN
    RAISE EXCEPTION 'connection is bound to another factory' USING ERRCODE = 'check_violation';
  END IF;
  -- A paper-raising mapping on a bound connection must name that factory
  -- exactly; a null factory would raise papers nowhere the binding allows.
  IF bound IS NOT NULL AND NEW.target_kind = 'create_document' AND NEW.site_id IS DISTINCT FROM bound THEN
    RAISE EXCEPTION 'a paper-raising mapping on a bound connection must name its factory' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER integration_mappings_factory_binding
  BEFORE INSERT OR UPDATE ON integration_mappings
  FOR EACH ROW EXECUTE FUNCTION integration_mapping_factory_binding();

-- Binding (or rebinding) a connection at the row: a shared company
-- connection cannot become personal while shares live, and mappings written
-- for another factory cannot be stranded on it. This closes the race
-- between the service checks and a concurrent share/mapping insert; the
-- share/mapping triggers take a share lock on the connection row, so the
-- two writers serialize instead of both passing.
CREATE OR REPLACE FUNCTION integration_binding_guard() RETURNS trigger AS $$
BEGIN
  IF NEW.site_id IS NOT NULL AND NEW.site_id IS DISTINCT FROM OLD.site_id THEN
    IF EXISTS (SELECT 1 FROM integration_shares
                WHERE integration_id = NEW.id AND revoked_at IS NULL) THEN
      RAISE EXCEPTION 'a shared connection cannot become a personal link' USING ERRCODE = 'check_violation';
    END IF;
    IF EXISTS (SELECT 1 FROM integration_mappings
                WHERE integration_id = NEW.id AND site_id IS NOT NULL
                  AND site_id IS DISTINCT FROM NEW.site_id) THEN
      RAISE EXCEPTION 'connection still has mappings for another factory' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER integrations_factory_binding
  BEFORE UPDATE OF site_id ON integrations
  FOR EACH ROW EXECUTE FUNCTION integration_binding_guard();

-- Linking your own external account to a factory you reach is every signed-in
-- account's right by default (integrations.ownAccount in the capability
-- catalog); an administrator can deny it per person or per factory with a
-- rule. Company connections stay with admin.integrations.
-- The capability joins the catalog the rules gate reads (073): without this
-- row the trigger refuses the rule below as an action nobody knows, and the
-- deferred gate refuses a capability with no rule, so both land together.
INSERT INTO access_actions (code, area, requires_rule) VALUES
  ('integrations.ownAccount', 'admin', true)
ON CONFLICT (code) DO UPDATE SET area = EXCLUDED.area, requires_rule = true;

INSERT INTO access_rules (code, subject_kind, action, resource_kind, effect, origin, note)
SELECT 'cap:integrations.ownAccount:everyone', 'everyone', 'integrations.ownAccount', 'global', 'allow', 'generated',
       'Held by every signed-in account'
WHERE NOT EXISTS (SELECT 1 FROM access_rules r WHERE r.code = 'cap:integrations.ownAccount:everyone');
