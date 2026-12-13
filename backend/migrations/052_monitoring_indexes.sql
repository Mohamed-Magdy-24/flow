-- 052: the per-person monitoring screen reads one year of papers grouped by the person who raised
-- them, and the steps those people decided. Both reads are driven by a date range, so the leading
-- column is the date and the person comes second; the columns the totals need ride along in the
-- index, so a year of papers is answered without touching the table.
CREATE INDEX documents_year_creator_idx
  ON documents (created_at, creator_id)
  INCLUDE (status, amount, currency, doc_type_id, site_id, workflow_id);

CREATE INDEX step_instances_assignee_decided_idx
  ON step_instances (assignee_id, decided_at)
  INCLUDE (assigned_at);

-- What one person is holding right now: the open steps assigned to them.
CREATE INDEX step_instances_assignee_open_idx
  ON step_instances (assignee_id) WHERE decided_at IS NULL;
