CREATE TABLE attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES documents(id),
  file_name text NOT NULL,
  mime_type text NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size >= 0),
  storage_key text NOT NULL UNIQUE,
  sha256 text NOT NULL,
  uploaded_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attachments_document_idx ON attachments (document_id);

CREATE TABLE chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES documents(id),
  author_id uuid NOT NULL REFERENCES users(id),
  body text NOT NULL DEFAULT '',
  attachment_id uuid REFERENCES attachments(id),
  edited_at timestamptz,
  hidden_at timestamptz,
  hidden_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (char_length(body) > 0 OR attachment_id IS NOT NULL)
);
CREATE INDEX chat_messages_document_idx ON chat_messages (document_id, created_at);
