-- Named saved filter sets per user (spec: productivity extras).
CREATE TABLE IF NOT EXISTS saved_filters (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id),
  name        text NOT NULL,
  params      jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS saved_filters_user ON saved_filters (user_id, created_at);
