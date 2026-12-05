-- Access requests: a person asks for roles, factories, document types or capabilities from inside the app.
-- An approver (finance manager, CFO, GM) grants all, part, or rejects; the decision and the grant land in one transaction.
CREATE TABLE access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 500),
  role_codes text[] NOT NULL DEFAULT '{}',
  type_codes text[] NOT NULL DEFAULT '{}',
  site_ids uuid[] NOT NULL DEFAULT '{}',
  capability_keys text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  decided_by uuid REFERENCES users(id),
  decided_at timestamptz,
  decision_note text CHECK (decision_note IS NULL OR char_length(decision_note) BETWEEN 1 AND 500),
  granted jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- One pending request per account, so nobody can spam the approvers.
CREATE UNIQUE INDEX access_requests_one_pending ON access_requests (user_id) WHERE status = 'pending';
CREATE INDEX access_requests_created ON access_requests (status, created_at DESC);
