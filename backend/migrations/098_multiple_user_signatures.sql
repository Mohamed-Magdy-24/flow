-- 098: several signatures per account, exactly one of them active.
-- A manager may keep a drawn signature, an extracted one from paper, and a
-- formal one side by side, each with its own label; approvals always carry
-- the active one. The single signature each account already holds becomes
-- its first, active, signature, so nothing changes for existing accounts.
-- Extraction happens on the client: the server only ever stores the
-- extracted PNG a client sends (enforced in the application; a legacy JPEG
-- row keeps working until its owner replaces it, so the mime check below
-- still allows it rather than deleting someone's only signature).

ALTER TABLE user_signatures DROP CONSTRAINT user_signatures_pkey;
ALTER TABLE user_signatures ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE user_signatures ADD PRIMARY KEY (id);
ALTER TABLE user_signatures ADD COLUMN label text NOT NULL DEFAULT 'Signature'
  CHECK (length(btrim(label)) BETWEEN 1 AND 60 AND label = btrim(label));
ALTER TABLE user_signatures ADD COLUMN is_active boolean NOT NULL DEFAULT true;
ALTER TABLE user_signatures RENAME COLUMN set_at TO updated_at;
ALTER TABLE user_signatures ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
UPDATE user_signatures SET created_at = updated_at;
ALTER TABLE user_signatures ADD CONSTRAINT user_signatures_image_size
  CHECK (octet_length(image) BETWEEN 1 AND 1048576);

-- At most one active signature per account, enforced by the database itself;
-- the service keeps exactly one active whenever the account holds any, by
-- promoting another signature when the active one is removed.
CREATE UNIQUE INDEX user_signatures_one_active_idx
  ON user_signatures (user_id) WHERE is_active;
-- Labels name the signatures on one account, so two of them may not share a
-- name, whatever case it was typed in.
CREATE UNIQUE INDEX user_signatures_label_idx
  ON user_signatures (user_id, lower(label));
CREATE INDEX user_signatures_user_idx
  ON user_signatures (user_id, created_at);
