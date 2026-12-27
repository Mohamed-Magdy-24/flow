CREATE TABLE IF NOT EXISTS sod_rules(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),action text NOT NULL,creator_role text NOT NULL,approver_role text NOT NULL,enabled boolean NOT NULL DEFAULT true,UNIQUE(action,creator_role,approver_role));
INSERT INTO sod_rules(action,creator_role,approver_role) VALUES('approve','*','*') ON CONFLICT DO NOTHING;
