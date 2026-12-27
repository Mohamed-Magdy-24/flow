CREATE TABLE IF NOT EXISTS vacant_role_escalations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),site_id uuid,role text NOT NULL,fallback_role text NOT NULL,reason text NOT NULL DEFAULT 'vacant',created_at timestamptz NOT NULL DEFAULT now(),resolved_at timestamptz);
CREATE INDEX IF NOT EXISTS vacant_role_open_idx ON vacant_role_escalations(role,site_id) WHERE resolved_at IS NULL;
