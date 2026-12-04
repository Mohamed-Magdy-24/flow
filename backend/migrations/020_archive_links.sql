-- 020: link an archive record to a live document (for example an old payment to the
-- same supplier). Many to many, removable, who linked it is kept.
CREATE TABLE IF NOT EXISTS archive_item_documents (
  archive_item_id uuid NOT NULL REFERENCES archive_items(id) ON DELETE CASCADE,
  document_id     uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  linked_by       uuid NOT NULL REFERENCES users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (archive_item_id, document_id)
);
CREATE INDEX IF NOT EXISTS archive_item_documents_doc ON archive_item_documents (document_id);
