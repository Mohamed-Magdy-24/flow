-- 066: the automation engine.
--
-- An automation is configuration: one trigger, conditions, actions, branches and loops, built on a
-- canvas by the GM, the CFO or an administrator. Nothing about a document type, a stage or a field is
-- written in the source; it is chosen in the UI and checked when the workflow is published.
--
-- The queue is these tables. A run and every step of it are rows, so a process that dies mid-run is
-- resumed from the step it had not finished, and a second replica cannot run the same step twice.

CREATE TABLE automation_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_en text NOT NULL,
  name_ar text NOT NULL,
  -- Empty means every factory.
  site_id uuid REFERENCES sites(id),
  -- Who hears about a failure, and the account the engine acts as: every grant, paper right and
  -- capability applies to that account exactly as it does to a person.
  owner_user_id uuid NOT NULL REFERENCES users(id),
  acting_user_id uuid NOT NULL REFERENCES users(id),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live', 'paused')),
  current_version_id uuid,
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

CREATE INDEX automation_workflows_state_idx ON automation_workflows (status) WHERE archived_at IS NULL;

-- One immutable snapshot of the graph. A published version is never updated: editing a live workflow
-- writes a new draft version, and a run keeps the version it started on.
CREATE TABLE automation_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL REFERENCES automation_workflows(id) ON DELETE CASCADE,
  version_no int NOT NULL CHECK (version_no > 0),
  definition jsonb NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'superseded')),
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  published_by uuid REFERENCES users(id),
  UNIQUE (workflow_id, version_no)
);

ALTER TABLE automation_workflows
  ADD CONSTRAINT automation_workflows_current_version_fk
  FOREIGN KEY (current_version_id) REFERENCES automation_versions(id) ON DELETE SET NULL;

-- Which live version hears which trigger. Written on publish, dropped on supersede, so the paper side
-- can ask "does anybody listen to this?" with one indexed query instead of reading every definition.
CREATE TABLE automation_trigger_index (
  workflow_id uuid NOT NULL REFERENCES automation_workflows(id) ON DELETE CASCADE,
  version_id uuid NOT NULL REFERENCES automation_versions(id) ON DELETE CASCADE,
  trigger_type text NOT NULL,
  PRIMARY KEY (workflow_id, trigger_type)
);

CREATE INDEX automation_trigger_index_type_idx ON automation_trigger_index (trigger_type);

-- The trigger inbox: one row per thing that happened, written in the transaction that caused it.
-- dedupe_key makes the same event arriving twice one row.
CREATE TABLE automation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  document_id uuid REFERENCES documents(id) ON DELETE SET NULL,
  site_id uuid REFERENCES sites(id),
  actor_id uuid REFERENCES users(id),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key text NOT NULL UNIQUE,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'claimed', 'done', 'filtered', 'failed')),
  reason_code text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX automation_events_state_idx ON automation_events (state, occurred_at);
CREATE INDEX automation_events_recent_idx ON automation_events (created_at DESC);

-- One run of one workflow on one event. The unique pair is what makes a repeated event one run.
CREATE TABLE automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL REFERENCES automation_workflows(id) ON DELETE CASCADE,
  version_id uuid NOT NULL REFERENCES automation_versions(id),
  event_id uuid NOT NULL REFERENCES automation_events(id) ON DELETE CASCADE,
  document_id uuid REFERENCES documents(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'waiting', 'succeeded', 'failed', 'cancelled')),
  -- Where the run is in the graph: the next node, the loop frames, the values it carries.
  cursor jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- How many workflows deep this run is, so start_workflow cannot recurse without end.
  depth int NOT NULL DEFAULT 0 CHECK (depth >= 0),
  parent_run_id uuid REFERENCES automation_runs(id) ON DELETE SET NULL,
  cancel_requested_at timestamptz,
  error text,
  reason_code text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workflow_id, event_id)
);

CREATE INDEX automation_runs_recent_idx ON automation_runs (created_at DESC);
CREATE INDEX automation_runs_open_idx ON automation_runs (status) WHERE status IN ('queued', 'running', 'waiting');

-- One node execution. Unique per (run, node, iteration): a retry reuses the row and increments the
-- attempt, it never writes a second one.
CREATE TABLE automation_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES automation_runs(id) ON DELETE CASCADE,
  node_id text NOT NULL,
  node_kind text NOT NULL,
  loop_index int NOT NULL DEFAULT 0 CHECK (loop_index >= 0),
  seq int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'waiting', 'succeeded', 'failed', 'dead', 'skipped', 'cancelled')),
  attempt int NOT NULL DEFAULT 0 CHECK (attempt >= 0),
  next_attempt_at timestamptz,
  -- The lease a claimed step holds. A process that dies leaves it behind, and the sweeper takes it back.
  locked_until timestamptz,
  idempotency_key text NOT NULL UNIQUE,
  input jsonb NOT NULL DEFAULT '{}'::jsonb,
  output jsonb,
  error text,
  reason_code text,
  wait_until timestamptz,
  replayed_by uuid REFERENCES users(id),
  replayed_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  duration_ms int,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, node_id, loop_index)
);

CREATE INDEX automation_steps_ready_idx ON automation_steps (next_attempt_at) WHERE status IN ('pending', 'failed');
CREATE INDEX automation_steps_run_idx ON automation_steps (run_id, seq);
CREATE INDEX automation_steps_dead_idx ON automation_steps (created_at DESC) WHERE status = 'dead';
CREATE INDEX automation_steps_waiting_idx ON automation_steps (wait_until) WHERE status = 'waiting';

-- Every attempt of every step: what it sent, what came back, how long it took, why it failed.
CREATE TABLE automation_step_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  step_id uuid NOT NULL REFERENCES automation_steps(id) ON DELETE CASCADE,
  attempt_no int NOT NULL CHECK (attempt_no > 0),
  outcome text NOT NULL CHECK (outcome IN ('succeeded', 'failed', 'timeout', 'refused')),
  request jsonb,
  response_status int,
  response_body text,
  error text,
  reason_code text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  duration_ms int,
  UNIQUE (step_id, attempt_no)
);

-- The inbound token of a workflow that listens for a webhook. Shown once, stored as a hash, like the
-- integration tokens it sits beside.
-- The fan-out of one event to the workflows that hear it: a run, or a refusal by the workflow's own
-- trigger filter with the reason. A person asking "why did my workflow not run" reads this.
CREATE TABLE automation_event_deliveries (
  event_id uuid NOT NULL REFERENCES automation_events(id) ON DELETE CASCADE,
  workflow_id uuid NOT NULL REFERENCES automation_workflows(id) ON DELETE CASCADE,
  outcome text NOT NULL CHECK (outcome IN ('run', 'filtered', 'failed')),
  reason_code text,
  run_id uuid REFERENCES automation_runs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, workflow_id)
);

CREATE INDEX automation_event_deliveries_workflow_idx ON automation_event_deliveries (workflow_id, created_at DESC);

CREATE TABLE automation_webhook_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL REFERENCES automation_workflows(id) ON DELETE CASCADE,
  label text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

-- One paper per step, whatever happens to the process: a step that re-runs after a crash finds its
-- own paper instead of raising a second one.
ALTER TABLE documents ADD COLUMN automation_step_id uuid;
CREATE UNIQUE INDEX documents_automation_step_idx ON documents (automation_step_id) WHERE automation_step_id IS NOT NULL;
