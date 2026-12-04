-- SLA reminders and escalations: one row per (document step instance, kind) so a
-- reminder or escalation is sent at most once per time a step is opened.
CREATE TABLE IF NOT EXISTS step_alerts (
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  step_no     int  NOT NULL,
  revision    int  NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('reminder', 'escalation')),
  sent_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (document_id, step_no, revision, kind)
);
