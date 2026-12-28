-- 135: who published a cycle version.
--
-- Publishing a cycle moves every document type on it onto a new workflow
-- version, so the history has to answer who did it. cycle_versions kept the
-- time and never the publisher; this adds it beside published_at. The canvas
-- service also writes an audit row for a publish and for a rollback.
ALTER TABLE cycle_versions ADD COLUMN IF NOT EXISTS published_by uuid REFERENCES users(id);
