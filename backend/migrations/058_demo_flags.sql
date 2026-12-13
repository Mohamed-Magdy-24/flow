-- Demonstration content is marked as such, so a screen can never pass a made-up form off as one of
-- the factory's own papers. A fresh production install has no document type and no cycle at all.
ALTER TABLE document_types ADD COLUMN is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE workflows ADD COLUMN is_demo boolean NOT NULL DEFAULT false;
