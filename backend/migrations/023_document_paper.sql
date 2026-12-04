-- 023: where the paper original of a document physically is, and with whom.
-- One current row per document; every change is also written to the audit log.
CREATE TABLE IF NOT EXISTS document_paper (
  document_id uuid PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
  holder      text CHECK (holder IS NULL OR length(holder) <= 120),
  location    text CHECK (location IS NULL OR length(location) <= 120),
  updated_by  uuid NOT NULL REFERENCES users(id),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
