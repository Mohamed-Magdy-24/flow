-- Granular capability system: department-scoped and time-limited overrides, plus document shares.
ALTER TABLE user_capabilities
  ADD COLUMN department_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  ADD COLUMN expires_at timestamptz;

ALTER TABLE user_capabilities DROP CONSTRAINT user_capabilities_pkey;
ALTER TABLE user_capabilities ADD PRIMARY KEY (user_id, capability, site_id, department_id);

-- documents.forward: a document shared with one person for viewing.
CREATE TABLE document_shares (
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  granted_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (document_id, user_id)
);
