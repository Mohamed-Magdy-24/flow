-- Absent-manager delegation (spec 4.6): a delegate acts with the delegator's
-- authority between starts_at and ends_at; expiry is time-based (no cron).
CREATE TABLE IF NOT EXISTS delegations (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delegator_id  uuid NOT NULL REFERENCES users(id),
  delegate_id   uuid NOT NULL REFERENCES users(id),
  starts_at     timestamptz NOT NULL,
  ends_at       timestamptz NOT NULL,
  doc_type_ids  uuid[] NULL,
  created_by    uuid NOT NULL REFERENCES users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  CHECK (delegator_id <> delegate_id)
);
CREATE INDEX IF NOT EXISTS delegations_delegate_active ON delegations (delegate_id, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS delegations_delegator ON delegations (delegator_id);

-- Approvals record both names: who decided, and whose authority they used.
ALTER TABLE step_instances ADD COLUMN IF NOT EXISTS on_behalf_of uuid NULL REFERENCES users(id);
