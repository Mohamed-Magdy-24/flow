-- A pull source is an external system Flow reads from on demand, described as data: the service URL,
-- the record set, the filter and the key that decides whether a record has been seen before. OData v4 is
-- the first kind because that is the protocol an ERP such as NAV exposes; the row is configuration, so a
-- second system of the same kind needs no code.

CREATE TABLE integration_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'odata' CHECK (kind IN ('odata')),
  name text NOT NULL,
  service_url text NOT NULL,
  entity_set text NOT NULL,
  filter text,
  select_fields text,
  order_by text,
  top_limit integer NOT NULL DEFAULT 10 CHECK (top_limit BETWEEN 1 AND 200),
  key_field text NOT NULL DEFAULT 'id',
  headers jsonb NOT NULL DEFAULT '{}'::jsonb,
  secret_cipher text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX integration_sources_integration_idx ON integration_sources (integration_id);
