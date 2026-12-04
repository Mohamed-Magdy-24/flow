-- Paper tracking (stuck documents, workload) reads only the open step of each in-review document.
CREATE INDEX IF NOT EXISTS step_instances_open_idx ON step_instances (assigned_at) WHERE decided_at IS NULL;
