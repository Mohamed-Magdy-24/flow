-- 024: when approved or paid documents are filed into the archive. closed_at is the moment a document reached a
-- closed status (kept by a trigger); the automatic filing waits auto_archive_days after it. One settings row.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS closed_at timestamptz;
UPDATE documents SET closed_at = updated_at WHERE status IN ('APPROVED', 'PAID') AND closed_at IS NULL;

CREATE OR REPLACE FUNCTION documents_set_closed_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status IN ('APPROVED', 'PAID') AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    NEW.closed_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS documents_closed_at ON documents;
CREATE TRIGGER documents_closed_at BEFORE INSERT OR UPDATE ON documents
  FOR EACH ROW EXECUTE FUNCTION documents_set_closed_at();

CREATE TABLE IF NOT EXISTS archive_policy (
  id                 smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  auto_archive_days  integer NOT NULL DEFAULT 30 CHECK (auto_archive_days BETWEEN 0 AND 3650),
  updated_by         uuid REFERENCES users(id),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
INSERT INTO archive_policy (id) VALUES (1) ON CONFLICT DO NOTHING;
