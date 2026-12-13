-- 053: every configuration export and import is recorded, so the finance team can see when the
-- settings were moved between installations, by whom, and how the last import ended.
CREATE TABLE config_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('export', 'import')),
  format_version int NOT NULL CHECK (format_version > 0),
  actor_id uuid NOT NULL REFERENCES users(id),
  -- 'applied' wrote everything, 'preview' is a dry run that wrote nothing, 'failed' stopped on an error.
  status text NOT NULL CHECK (status IN ('applied', 'preview', 'failed')),
  -- SHA-256 of the file itself, so the same file imported twice can be recognised.
  checksum text NOT NULL CHECK (checksum ~ '^[0-9a-f]{64}$'),
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX config_transfers_created_idx ON config_transfers (created_at DESC);
CREATE INDEX config_transfers_checksum_idx ON config_transfers (checksum, created_at DESC);
