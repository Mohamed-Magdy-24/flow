-- A cancelled run has to be able to say who stopped it: the run page answers "who cancelled this"
-- from the row itself rather than from an audit lookup that may have been rotated away.
ALTER TABLE automation_runs ADD COLUMN IF NOT EXISTS cancelled_by uuid REFERENCES users(id);
