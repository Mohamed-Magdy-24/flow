-- Integrations are configuration, not code: an external system is described here and the engine runs it.
-- Every inbound and outbound call is recorded with its payload, attempt, latency and the real error, so
-- nothing is lost silently and a failed call can be replayed.

CREATE TABLE integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_ar text NOT NULL,
  site_id uuid REFERENCES sites(id),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- An endpoint is one direction of one integration. The secret is stored encrypted (see
-- integration-secret.ts); the column holds ciphertext, never the value.
CREATE TABLE integration_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  url text,
  method text NOT NULL DEFAULT 'POST',
  headers jsonb NOT NULL DEFAULT '{}'::jsonb,
  body_template text,
  timeout_ms integer NOT NULL DEFAULT 10000,
  secret_cipher text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- A token is shown once when it is created and stored as a hash; the webhook URL carries the token.
CREATE TABLE integration_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  label text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

-- What an inbound payload becomes: a new paper of a type, or a status change on an existing one.
CREATE TABLE integration_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  target_kind text NOT NULL CHECK (target_kind IN ('create_document', 'change_status')),
  type_code text,
  site_id uuid REFERENCES sites(id),
  status_code text,
  created_by_user_id uuid REFERENCES users(id),
  idempotency_field text NOT NULL DEFAULT 'id',
  required_fields text[] NOT NULL DEFAULT '{}',
  field_map jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- One row per call, inbound or outbound. state: pending, delivered, failed (will retry), dead (gave up).
CREATE TABLE integration_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid REFERENCES integrations(id) ON DELETE SET NULL,
  endpoint_id uuid REFERENCES integration_endpoints(id) ON DELETE SET NULL,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  event text,
  endpoint_url text,
  document_id uuid REFERENCES documents(id) ON DELETE SET NULL,
  idempotency_key text,
  request jsonb,
  response_status integer,
  response_body text,
  latency_ms integer,
  attempt integer NOT NULL DEFAULT 1,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'delivered', 'failed', 'dead')),
  error text,
  next_attempt_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- The same event delivered twice never makes two papers.
CREATE UNIQUE INDEX integration_calls_idempotency_idx
  ON integration_calls (integration_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX integration_calls_due_idx ON integration_calls (state, next_attempt_at);
CREATE INDEX integration_calls_created_idx ON integration_calls (created_at DESC);
CREATE INDEX integration_calls_document_idx ON integration_calls (document_id);
