-- 055: one signature per manager, bound to the account it belongs to.
-- An approver draws or uploads it once; every approval they give carries that picture, so nobody
-- has to sign the same paper twice or ask a colleague for their mark.
CREATE TABLE user_signatures (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mime    text NOT NULL CHECK (mime IN ('image/png', 'image/jpeg')),
  image   bytea NOT NULL,
  set_at  timestamptz NOT NULL DEFAULT now()
);

-- The mark on the paper carries the signer's name, Flow ID and position as they were when they
-- signed. A later rename, a moved position or a replaced signature cannot rewrite who signed.
ALTER TABLE document_signatures ADD COLUMN signer_name text;
ALTER TABLE document_signatures ADD COLUMN signer_public_id text;
ALTER TABLE document_signatures ADD COLUMN signer_role_code text;

UPDATE document_signatures sig
   SET signer_name = u.full_name,
       signer_public_id = u.public_id
  FROM users u
 WHERE u.id = sig.signer_id;
