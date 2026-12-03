-- 014: document type administration (CFO/GM). Required attachment count per type.
ALTER TABLE document_types ADD COLUMN min_attachments int NOT NULL DEFAULT 0 CHECK (min_attachments BETWEEN 0 AND 20);
