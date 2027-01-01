-- His section 14: "He can send a photo, a document ... in a chat". A chat file belongs to the
-- conversation, not to a paper, so it has its own table: the attachments table keeps its rule that
-- every row belongs to a document, and nothing here can be mistaken for a paper's file.
CREATE TABLE IF NOT EXISTS dm_attachments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES dm_conversations(id) ON DELETE CASCADE,
  file_name       text NOT NULL,
  mime_type       text NOT NULL,
  byte_size       bigint NOT NULL CHECK (byte_size >= 0),
  storage_key     text NOT NULL UNIQUE,
  sha256          text NOT NULL,
  uploaded_by     uuid NOT NULL REFERENCES users(id),
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dm_attachments_conversation_idx ON dm_attachments (conversation_id, created_at);

ALTER TABLE dm_messages
  ADD COLUMN IF NOT EXISTS attachment_id uuid NULL REFERENCES dm_attachments(id) ON DELETE SET NULL;
ALTER TABLE dm_messages DROP CONSTRAINT IF EXISTS dm_messages_body_check;
ALTER TABLE dm_messages ADD CONSTRAINT dm_messages_body_check
  CHECK (char_length(body) > 0 OR document_id IS NOT NULL OR attachment_id IS NOT NULL);
