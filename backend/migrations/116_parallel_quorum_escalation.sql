-- Suggestions #13/#15: parallel approval (quorum) and time escalation transfer.
--
-- A stage may need more than one distinct approver before the paper moves:
-- approval_quorum is how many (1 = the behaviour every existing cycle has).
-- Each approval that does not complete the stage is a vote in step_approvals,
-- keyed by the authority it was cast with so a delegate and their delegator
-- cannot count twice for the same seat.
ALTER TABLE workflow_steps
  ADD COLUMN IF NOT EXISTS approval_quorum int NOT NULL DEFAULT 1
  CHECK (approval_quorum BETWEEN 1 AND 20);

CREATE TABLE IF NOT EXISTS step_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  step_no int NOT NULL CHECK (step_no > 0),
  revision int NOT NULL,
  approver_id uuid NOT NULL REFERENCES users(id),
  -- The seat the vote counts for: the delegator when a deputy voted, else the approver.
  authority_id uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, step_no, revision, authority_id),
  UNIQUE (document_id, step_no, revision, approver_id)
);
CREATE INDEX IF NOT EXISTS step_approvals_document_idx
  ON step_approvals (document_id, revision, step_no);

-- Same row-security treatment as migration 115: RLS on and forced, the runtime
-- role's permissive policy, and a restrictive context policy (no site_id; a row
-- is reachable only inside a transaction that pinned a tenant or system
-- context, fail-closed like the rest of the schema).
ALTER TABLE public.step_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.step_approvals FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.step_approvals FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.step_approvals TO flow_app;
DROP POLICY IF EXISTS flow_app_all ON public.step_approvals;
CREATE POLICY flow_app_all ON public.step_approvals
  FOR ALL TO flow_app USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS flow_context_required ON public.step_approvals;
CREATE POLICY flow_context_required ON public.step_approvals AS RESTRICTIVE
  USING (coalesce(current_setting('app.user_id', true), '') <> ''
         OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))
  WITH CHECK (coalesce(current_setting('app.user_id', true), '') <> ''
         OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')));

-- Escalation transfer (#13) hands one stuck paper to its manager through the
-- deputy mechanism (#14), scoped to that paper only: document_id narrows a
-- delegation to a single document, and origin says who created it so the
-- delegations screen can tell an automatic transfer from a manual deputy.
ALTER TABLE delegations
  ADD COLUMN IF NOT EXISTS document_id uuid REFERENCES documents(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS origin text NOT NULL DEFAULT 'manual'
  CHECK (origin IN ('manual', 'escalation'));
CREATE INDEX IF NOT EXISTS delegations_document_idx
  ON delegations (document_id) WHERE document_id IS NOT NULL;

-- The SLA sweep now records four once-only kinds per open step: the holder
-- reminder, the manager notice, the senior escalation, and the transfer.
ALTER TABLE step_alerts DROP CONSTRAINT IF EXISTS step_alerts_kind_check;
ALTER TABLE step_alerts ADD CONSTRAINT step_alerts_kind_check
  CHECK (kind IN ('reminder', 'manager', 'escalation', 'transfer'));
