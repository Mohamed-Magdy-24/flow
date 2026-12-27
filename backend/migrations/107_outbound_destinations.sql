CREATE TABLE IF NOT EXISTS outbound_destinations(host text PRIMARY KEY,allow_private boolean NOT NULL DEFAULT false,note text,created_at timestamptz NOT NULL DEFAULT now());
