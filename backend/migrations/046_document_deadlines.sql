-- 046: deadlines on a paper.
--
-- A return comes back to its writer with a due date to fix and resubmit, and every approval stage
-- gets its own due date counted from the moment that stage opened for that paper. One row per
-- paper, revision and kind, so a renewed deadline is a new row: the earlier one stays as the record
-- of what was asked and how it ended. No two open deadlines of the same kind can exist for one
-- paper and revision, so a resubmission can never leave the old clock running next to the new one.
CREATE TABLE IF NOT EXISTS document_deadlines (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  revision    int  NOT NULL CHECK (revision > 0),
  kind        text NOT NULL CHECK (kind IN ('resubmit', 'step')),
  step_no     int  CHECK (step_no IS NULL OR step_no > 0),
  due_at      timestamptz NOT NULL,
  set_at      timestamptz NOT NULL DEFAULT now(),
  closed_at   timestamptz,
  outcome     text CHECK (outcome IN ('met', 'superseded')),
  CONSTRAINT document_deadlines_kind_scope CHECK (
    (kind = 'resubmit' AND step_no IS NULL) OR (kind = 'step' AND step_no IS NOT NULL)
  ),
  CONSTRAINT document_deadlines_closed_together CHECK ((closed_at IS NULL) = (outcome IS NULL))
);

-- At most one open deadline of each kind for a paper revision.
CREATE UNIQUE INDEX IF NOT EXISTS document_deadlines_open_key
  ON document_deadlines (document_id, revision, kind, COALESCE(step_no, 0))
  WHERE closed_at IS NULL;

-- The sweep walks open deadlines in due order.
CREATE INDEX IF NOT EXISTS document_deadlines_open_due_idx
  ON document_deadlines (due_at) WHERE closed_at IS NULL;

-- A paper's own deadlines, newest revision first, for its page and its timeline.
CREATE INDEX IF NOT EXISTS document_deadlines_document_idx
  ON document_deadlines (document_id, revision DESC, set_at DESC);
