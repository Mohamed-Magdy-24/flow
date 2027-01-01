-- His section 14: "He can ... send ... stickers, create stickers". A sticker belongs to the person who
-- made it, so it can be sent again and again; a message carries one the way it carries a paper or a
-- file, and a message that carries a sticker may have no words at all.
CREATE TABLE IF NOT EXISTS dm_stickers (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label       text NOT NULL DEFAULT '',
  file_name   text NOT NULL,
  mime_type   text NOT NULL,
  byte_size   bigint NOT NULL CHECK (byte_size >= 0),
  storage_key text NOT NULL UNIQUE,
  sha256      text NOT NULL,
  removed_at  timestamptz NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dm_stickers_owner_idx ON dm_stickers (owner_id, created_at DESC);

ALTER TABLE dm_messages
  ADD COLUMN IF NOT EXISTS sticker_id uuid NULL REFERENCES dm_stickers(id) ON DELETE CASCADE;
ALTER TABLE dm_messages DROP CONSTRAINT IF EXISTS dm_messages_body_check;
ALTER TABLE dm_messages ADD CONSTRAINT dm_messages_body_check
  CHECK (char_length(body) > 0 OR document_id IS NOT NULL OR attachment_id IS NOT NULL OR sticker_id IS NOT NULL);
