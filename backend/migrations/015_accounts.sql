-- 015: permission-based accounts: public ID, profile photo, per-type creation grants.
CREATE SEQUENCE user_public_seq START 1001;
ALTER TABLE users ADD COLUMN public_id text UNIQUE;
UPDATE users SET public_id = 'FL-' || nextval('user_public_seq') WHERE public_id IS NULL;
ALTER TABLE users ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE users ALTER COLUMN public_id SET DEFAULT ('FL-' || nextval('user_public_seq'));
ALTER TABLE users ADD COLUMN avatar bytea;
ALTER TABLE users ADD COLUMN avatar_mime text;
ALTER TABLE users ADD COLUMN avatar_updated_at timestamptz;
ALTER TABLE users ADD COLUMN job_title text CHECK (job_title IS NULL OR length(job_title) <= 80);
ALTER TABLE users ADD COLUMN phone text CHECK (phone IS NULL OR length(phone) <= 30);

CREATE TABLE user_type_grants (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doc_type_id uuid NOT NULL REFERENCES document_types(id) ON DELETE CASCADE,
  granted_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, doc_type_id)
);
