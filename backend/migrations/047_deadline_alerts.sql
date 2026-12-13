-- 047: one reminder and one overdue notice per deadline row.
--
-- The deadline sweep runs on a timer, so the same paper is looked at again and again while its due
-- date approaches and passes. This table is what makes each notice go out once: the insert wins or
-- loses, and only the run that inserted the row sends the notification.
CREATE TABLE IF NOT EXISTS deadline_alerts (
  deadline_id uuid NOT NULL REFERENCES document_deadlines(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('due_soon', 'overdue')),
  sent_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (deadline_id, kind)
);
