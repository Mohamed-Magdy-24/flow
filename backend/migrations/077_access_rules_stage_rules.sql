-- 081: every stage of every cycle becomes a rule on that stage.
--
-- A stage's authority is its role. Writing it as a rule is what lets a person rule close one stage
-- for one person, lets the why panel name the stage in words, and lets the refusal for anybody else
-- name a rule instead of saying "no matching rule". The role's allow is more specific than the
-- deny for everyone on the same stage, so the role still holds it; the deny is what explains the
-- refusal to anyone else.
--
-- Two stages of one cycle held by the same role are two rules, because the stage is part of the
-- rule's identity - which is also why they are not duplicates of each other.
--
-- The number on this file is provisional: the build lead assigns migration numbers at merge.

CREATE OR REPLACE FUNCTION flow_refresh_stage_rules(wf uuid) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM access_rules WHERE resource_step_id IN (SELECT id FROM workflow_steps WHERE workflow_id = wf);

  -- The role the stage names holds it.
  INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, resource_step_id, effect, origin, note)
  SELECT 'step:' || ws.id::text || ':role:' || ws.role_code, 'role', ws.role_code, 'documents.approve', 'step', ws.id,
         'allow', 'generated', 'Stage ' || ws.step_no || ' of the ' || w.code || ' cycle is held by this role'
  FROM workflow_steps ws JOIN workflows w ON w.id = ws.workflow_id
  WHERE ws.workflow_id = wf;

  -- Everybody else is refused here, and the refusal says which stage and whose it is.
  INSERT INTO access_rules (code, subject_kind, action, resource_kind, resource_step_id, effect, origin, note)
  SELECT 'step:' || ws.id::text || ':everyone', 'everyone', 'documents.approve', 'step', ws.id, 'deny', 'generated',
         'Stage ' || ws.step_no || ' of the ' || w.code || ' cycle is for the ' || ws.role_code || ' role'
  FROM workflow_steps ws JOIN workflows w ON w.id = ws.workflow_id
  WHERE ws.workflow_id = wf;
END $$;

CREATE OR REPLACE FUNCTION flow_stage_rules_trigger() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM flow_refresh_stage_rules(OLD.workflow_id);
  ELSE
    PERFORM flow_refresh_stage_rules(NEW.workflow_id);
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER workflow_steps_access_rules AFTER INSERT OR UPDATE OR DELETE ON workflow_steps
  FOR EACH ROW EXECUTE FUNCTION flow_stage_rules_trigger();

SELECT flow_refresh_stage_rules(id) FROM workflows;
