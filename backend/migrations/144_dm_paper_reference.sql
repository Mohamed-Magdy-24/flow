-- His section 14: "Sending a paper to someone: send then @ shows many names ... or he types the ID
-- directly". A direct message can name one paper, and the thread shows it as a paper rather than as a
-- sentence about one. The column is the reference; opening it still goes through the paper's own access
-- checks, so a message can never hand someone a paper they may not open.
ALTER TABLE dm_messages
  ADD COLUMN IF NOT EXISTS document_id uuid NULL REFERENCES documents(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS dm_messages_document_idx ON dm_messages (document_id) WHERE document_id IS NOT NULL;

-- A message that carries only a paper is still a message: the text check allows an empty body when a
-- paper is named, and never allows both to be empty.
ALTER TABLE dm_messages DROP CONSTRAINT IF EXISTS dm_messages_body_check;
ALTER TABLE dm_messages ADD CONSTRAINT dm_messages_body_check CHECK (char_length(body) > 0 OR document_id IS NOT NULL);
