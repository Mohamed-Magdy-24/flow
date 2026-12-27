CREATE TABLE IF NOT EXISTS cycle_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 workflow_id uuid NOT NULL,
 version integer NOT NULL,
 state text NOT NULL CHECK (state IN ('draft','published')),
 canvas jsonb NOT NULL,
 created_by uuid,
 created_at timestamptz NOT NULL DEFAULT now(),
 published_at timestamptz,
 UNIQUE (workflow_id, version)
);
CREATE UNIQUE INDEX IF NOT EXISTS cycle_versions_one_draft ON cycle_versions (workflow_id) WHERE state='draft';
CREATE INDEX IF NOT EXISTS cycle_versions_workflow_idx ON cycle_versions (workflow_id, version DESC);
