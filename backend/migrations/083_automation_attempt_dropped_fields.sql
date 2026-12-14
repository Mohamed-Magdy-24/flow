-- What a step left out of the body it sent, by name. A rule that hides a field makes the body smaller,
-- and a smaller body can be an incomplete order: the record has to say which field was not there, so a
-- person can see it rather than discover it downstream.
ALTER TABLE automation_step_attempts ADD COLUMN IF NOT EXISTS dropped_fields text[] NOT NULL DEFAULT '{}';
