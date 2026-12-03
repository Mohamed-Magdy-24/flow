-- Step-level SLAs: expected hours a document may wait at each approval step.
ALTER TABLE workflow_steps ADD COLUMN IF NOT EXISTS sla_hours int NOT NULL DEFAULT 24;

-- Finance-heavy steps get 48h; everything else keeps the 24h default.
UPDATE workflow_steps SET sla_hours = 48 WHERE role_code IN ('treasury_manager', 'cfo', 'gm', 'finance_manager');
