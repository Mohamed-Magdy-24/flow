-- His section 32: "the name, and from what time and date to what, and the other approves, done" - a
-- delegation is not in force until the delegate accepts it. Pending, accepted and declined are three
-- states of one row: accepted_at and declined_at are mutually exclusive, and only an accepted row
-- inside its window is effective.
ALTER TABLE delegations
  ADD COLUMN IF NOT EXISTS accepted_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS declined_at timestamptz NULL;

-- Existing rows were created under the old rule, where creating a delegation was enough and the
-- delegate acted from that moment. They are recorded as accepted at their own start, so nobody's
-- deputy stops working because of this migration.
UPDATE delegations SET accepted_at = starts_at
  WHERE accepted_at IS NULL AND declined_at IS NULL AND origin = 'manual';

-- Automatic escalation transfers are made by the system to the manager whose paper is stuck, never
-- accepted by hand: they are in force from creation.
UPDATE delegations SET accepted_at = created_at
  WHERE accepted_at IS NULL AND declined_at IS NULL AND origin = 'escalation';

CREATE INDEX IF NOT EXISTS delegations_delegate_pending
  ON delegations (delegate_id) WHERE accepted_at IS NULL AND declined_at IS NULL;
