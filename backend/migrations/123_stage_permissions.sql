-- Suggestion #41: per-stage view/edit permission matrix, beyond the holder.
--
-- A stage may name extra roles and people who may open a paper while it stands
-- at that stage (view), and extra roles and people who may edit its content
-- while it stands there (edit). Edit implies view at runtime. The holder is
-- unchanged: these columns never grant a decision, and an empty matrix is the
-- behaviour every existing cycle has. The matrix is stage data, edited on the
-- cycle canvas node (config.stagePermissions) and derived onto the runtime
-- step, so in-flight papers keep the matrix of the cycle version they started
-- on. A factory a deny closes, field rules and segregation of duties still win
-- in the application layer; these columns only widen who may open/edit.
ALTER TABLE workflow_steps
  ADD COLUMN IF NOT EXISTS view_role_codes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS edit_role_codes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS view_user_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS edit_user_ids uuid[] NOT NULL DEFAULT '{}';

-- Global instant search (#28) matches attachment names and creator names
-- inside the caller's visible scope; these keep that lookup off a full scan.
CREATE INDEX IF NOT EXISTS attachments_file_name_lower_idx
  ON attachments (lower(file_name));
CREATE INDEX IF NOT EXISTS documents_number_lower_idx
  ON documents (lower(number)) WHERE number IS NOT NULL;
CREATE INDEX IF NOT EXISTS step_instances_decided_idx
  ON step_instances (document_id, step_no, decided_at)
  WHERE decided_at IS NOT NULL;
