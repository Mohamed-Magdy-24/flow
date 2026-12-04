-- 022: an archive record filed automatically from a completed document remembers which
-- document it came from. The unique index makes auto-filing idempotent.
ALTER TABLE archive_items ADD COLUMN IF NOT EXISTS source_document_id uuid REFERENCES documents(id);
CREATE UNIQUE INDEX IF NOT EXISTS archive_items_source_document_uq ON archive_items (source_document_id) WHERE source_document_id IS NOT NULL;
