-- Maker-checker for privilege changes (separation of duties). A change that expands
-- what anybody may do — or that the classifier cannot prove restrictive — is stored
-- here as a pending proposal instead of being applied. A checker who is neither the
-- maker nor a beneficiary approves it; approval re-reads the base the proposal was
-- made against (base_hash) and applies the stored payload in the same transaction,
-- so a stale proposal conflicts instead of landing on moved ground. Restrictive and
-- neutral changes never reach this table: they apply at once.
-- (114 is reserved for the outbound-destination SSRF work.)
CREATE TABLE privilege_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN (
    'rules', 'role', 'capability', 'account-access',
    'paper-permissions', 'access-request', 'config-import')),
  -- create / update / delete / approve, as the originating surface names it.
  operation text NOT NULL CHECK (length(operation) BETWEEN 1 AND 40),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'conflict')),
  maker_id uuid NOT NULL REFERENCES users(id),
  checker_id uuid REFERENCES users(id),
  -- The account that directly gains, when the change names one person.
  beneficiary_user_id uuid REFERENCES users(id),
  -- Who gains, as a descriptor the checker check can read without the payload:
  -- {kind:'person'|'role'|'department'|'factory'|'everyone', userId, roleCode, siteId, departmentId}.
  subject jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(subject) = 'object'),
  -- The row the change is about (a rule, an access request), when there is one.
  target_id uuid,
  classification text NOT NULL CHECK (classification IN ('expansion', 'restrictive', 'neutral', 'unclassifiable')),
  self_benefit boolean NOT NULL DEFAULT false,
  lockout_risk boolean NOT NULL DEFAULT false,
  reasons jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(reasons) = 'array'),
  diff jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(diff) = 'array'),
  -- The proposed change, exactly as it will be applied on approval.
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  -- The state the proposal was classified against, and its canonical hash.
  base_snapshot jsonb,
  base_hash text NOT NULL CHECK (length(base_hash) = 64),
  -- What applying produced (for example the created rule's id and code).
  result jsonb,
  decision_note text CHECK (decision_note IS NULL OR char_length(decision_note) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  applied_at timestamptz,
  -- The checker is never the maker, and never the person who gains.
  CONSTRAINT privilege_change_checker_not_maker CHECK (checker_id IS NULL OR checker_id <> maker_id),
  CONSTRAINT privilege_change_checker_not_beneficiary
    CHECK (checker_id IS NULL OR beneficiary_user_id IS NULL OR checker_id <> beneficiary_user_id),
  CONSTRAINT privilege_change_decided_shape CHECK (
    (status = 'pending' AND checker_id IS NULL AND decided_at IS NULL)
    OR (status = 'cancelled' AND decided_at IS NOT NULL)
    OR (status IN ('approved', 'rejected', 'conflict') AND checker_id IS NOT NULL AND decided_at IS NOT NULL))
);

-- One pending proposal per target: two makers cannot queue rival edits of one rule
-- or rival grants on one access request. Creates (no target) may queue freely.
CREATE UNIQUE INDEX privilege_change_one_pending_per_target
  ON privilege_change_requests (kind, target_id)
  WHERE status = 'pending' AND target_id IS NOT NULL;
CREATE INDEX privilege_change_status_created ON privilege_change_requests (status, created_at DESC);
CREATE INDEX privilege_change_maker_created ON privilege_change_requests (maker_id, created_at DESC);

-- Same row-security treatment as the tables migration 112 brought in line: RLS on and
-- forced, the runtime role's permissive policy, and a restrictive context policy (this
-- table has no site_id; a row is reachable only inside a transaction that pinned a
-- tenant or system context, fail-closed like the rest of the schema).
ALTER TABLE public.privilege_change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privilege_change_requests FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.privilege_change_requests FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.privilege_change_requests TO flow_app;
DROP POLICY IF EXISTS flow_app_all ON public.privilege_change_requests;
CREATE POLICY flow_app_all ON public.privilege_change_requests
  FOR ALL TO flow_app USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS flow_context_required ON public.privilege_change_requests;
CREATE POLICY flow_context_required ON public.privilege_change_requests AS RESTRICTIVE
  USING (coalesce(current_setting('app.user_id', true), '') <> ''
         OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))
  WITH CHECK (coalesce(current_setting('app.user_id', true), '') <> ''
         OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')));
