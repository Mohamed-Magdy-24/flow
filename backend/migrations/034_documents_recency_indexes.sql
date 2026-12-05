-- Lists sorted by last update read the newest rows first instead of sorting every match.
-- Plain CREATE INDEX: it blocks writes to documents while it builds, so run it in a quiet window.
CREATE INDEX IF NOT EXISTS documents_updated_idx ON documents (updated_at DESC, id);
CREATE INDEX IF NOT EXISTS documents_status_updated_idx ON documents (status, updated_at DESC, id);
