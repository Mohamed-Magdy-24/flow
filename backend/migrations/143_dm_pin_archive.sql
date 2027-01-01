-- His section 14: "pin any chat he wants, and archive any chat he wants, exactly like WhatsApp". Both
-- belong to the person, not the conversation: one participant pinning or archiving does nothing to the
-- other's list, which is why they live on the participant row beside last_read_at.
ALTER TABLE dm_participants
  ADD COLUMN IF NOT EXISTS pinned_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz NULL;

CREATE INDEX IF NOT EXISTS dm_participants_pinned ON dm_participants (user_id, pinned_at) WHERE pinned_at IS NOT NULL;
