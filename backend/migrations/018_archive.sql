-- 018: the archive. Legacy files live on archive records, outside the approval
-- workflow: a record is one old document (title, reference, date, type text) with
-- one or more scanned files. Soft-deleted so a delete never loses the record.
CREATE TABLE archive_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES sites(id),
  type_code text NOT NULL CHECK (length(type_code) BETWEEN 1 AND 40),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  reference_no text CHECK (reference_no IS NULL OR length(reference_no) <= 80),
  doc_date date NOT NULL,
  notes text CHECK (notes IS NULL OR length(notes) <= 2000),
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES users(id)
);

CREATE TABLE archive_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES archive_items(id) ON DELETE CASCADE,
  file_name text NOT NULL CHECK (length(file_name) BETWEEN 1 AND 200),
  mime_type text NOT NULL,
  byte_size bigint NOT NULL,
  storage_key text NOT NULL UNIQUE,
  sha256 text NOT NULL,
  uploaded_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX archive_items_site_date ON archive_items (site_id, doc_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX archive_files_item ON archive_files (item_id);
