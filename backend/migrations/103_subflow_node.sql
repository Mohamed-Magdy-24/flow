-- 103: a subflow node invokes another paper type's cycle from inside a canvas.
--
-- The node is a stage like any other: it takes a step number, the paper waits at it, and the
-- linked paper it raises decides which side the waiting paper leaves by. Nobody holds it, so
-- the stage carries no role and no named person, and no generated stage rule names a holder
-- for it. The link records which stage and revision of the parent is waiting and, once the
-- linked paper finishes, which side it sent the parent down, so the outcome is read from the
-- link itself and a second outcome can never move the parent twice.

-- Both sides of a branch may lead to the same next card (a subflow whose completion and
-- rejection both continue to accounting, say). The old uniqueness on (from, to) silently
-- dropped the second side when the canvas saved, so the side is part of the identity now.
ALTER TABLE cycle_edges DROP CONSTRAINT IF EXISTS cycle_edges_from_node_to_node_key;
CREATE UNIQUE INDEX cycle_edges_from_to_branch_idx
  ON cycle_edges (from_node, to_node, COALESCE(branch, ''));

ALTER TABLE cycle_nodes DROP CONSTRAINT IF EXISTS cycle_nodes_kind_check;
ALTER TABLE cycle_nodes ADD CONSTRAINT cycle_nodes_kind_check
  CHECK (kind IN ('trigger', 'approval', 'action', 'subflow'));

ALTER TABLE workflow_steps DROP CONSTRAINT IF EXISTS workflow_steps_action_kind_check;
ALTER TABLE workflow_steps ADD CONSTRAINT workflow_steps_action_kind_check
  CHECK (action_kind IN ('approve', 'receive_and_approve', 'subflow'));

ALTER TABLE workflow_steps DROP CONSTRAINT IF EXISTS workflow_steps_holder_check;
ALTER TABLE workflow_steps ADD CONSTRAINT workflow_steps_holder_check
  CHECK (role_code IS NOT NULL OR assignee_user_id IS NOT NULL OR action_kind = 'subflow');

ALTER TABLE document_links ADD COLUMN kind text NOT NULL DEFAULT 'spawn'
  CHECK (kind IN ('spawn', 'subflow'));
ALTER TABLE document_links ADD COLUMN parent_step_no int;
ALTER TABLE document_links ADD COLUMN parent_revision int;
ALTER TABLE document_links ADD COLUMN resolved_branch text
  CHECK (resolved_branch IS NULL OR resolved_branch IN ('true', 'false'));
ALTER TABLE document_links ADD COLUMN resolved_at timestamptz;

-- One waiting parent, one linked paper per subflow stage: a retried decision cannot raise a
-- second child for the same wait, and the resolved link stays as the record of the outcome.
CREATE UNIQUE INDEX document_links_one_waiting_subflow_idx
  ON document_links (parent_document_id, node_id)
  WHERE kind = 'subflow' AND resolved_at IS NULL;

ALTER TABLE handover_log DROP CONSTRAINT IF EXISTS handover_log_kind_check;
ALTER TABLE handover_log ADD CONSTRAINT handover_log_kind_check
  CHECK (kind IN ('submit', 'receive', 'approve', 'return', 'relay', 'withdraw', 'purchase', 'pay', 'cancel',
                  'subflow_start', 'subflow_true', 'subflow_false'));

-- The generated stage rules, with subflow stages left out: a stage nobody holds must not gain
-- a holder rule, and the everyone-deny would only name a role the stage does not have.
CREATE OR REPLACE FUNCTION flow_refresh_stage_rules(wf uuid) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM access_rules WHERE origin = 'generated' AND resource_step_id IN (SELECT id FROM workflow_steps WHERE workflow_id = wf);

  -- The role the stage names holds it, when the stage is a role stage.
  INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, resource_step_id, effect, origin, note)
  SELECT 'step:' || ws.id::text || ':role:' || ws.role_code, 'role', ws.role_code, 'documents.approve', 'step', ws.id,
         'allow', 'generated', 'Stage ' || ws.step_no || ' of the ' || w.code || ' cycle is held by this role'
  FROM workflow_steps ws JOIN workflows w ON w.id = ws.workflow_id
  WHERE ws.workflow_id = wf AND ws.assignee_user_id IS NULL AND ws.role_code IS NOT NULL
    AND ws.action_kind <> 'subflow';

  -- A stage given to one named employee is held by that employee alone.
  INSERT INTO access_rules (code, subject_kind, subject_user_id, action, resource_kind, resource_step_id, effect, origin, note)
  SELECT 'step:' || ws.id::text || ':person:' || ws.assignee_user_id::text, 'person', ws.assignee_user_id,
         'documents.approve', 'step', ws.id, 'allow', 'generated',
         'Stage ' || ws.step_no || ' of the ' || w.code || ' cycle is held by this named person'
  FROM workflow_steps ws JOIN workflows w ON w.id = ws.workflow_id
  WHERE ws.workflow_id = wf AND ws.assignee_user_id IS NOT NULL
    AND ws.action_kind <> 'subflow';

  -- Everybody else is refused here, and the refusal says which stage it is.
  INSERT INTO access_rules (code, subject_kind, action, resource_kind, resource_step_id, effect, origin, note)
  SELECT 'step:' || ws.id::text || ':everyone', 'everyone', 'documents.approve', 'step', ws.id, 'deny', 'generated',
         CASE WHEN ws.assignee_user_id IS NOT NULL
              THEN 'Stage ' || ws.step_no || ' of the ' || w.code || ' cycle is for its named holder'
              ELSE 'Stage ' || ws.step_no || ' of the ' || w.code || ' cycle is for the ' || ws.role_code || ' role' END
  FROM workflow_steps ws JOIN workflows w ON w.id = ws.workflow_id
  WHERE ws.workflow_id = wf AND ws.action_kind <> 'subflow';
END $$;

SELECT flow_refresh_stage_rules(id) FROM workflows;
