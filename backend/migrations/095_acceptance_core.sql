-- 095: acceptance core — named attachment slots and signature placement per paper
-- type, a named person as a cycle stage, and all-factories roles that actually
-- reach both factories.
--
-- Attachment slots: a type names the papers it must carry ("supplier invoice",
-- required; "delivery note", optional). min_attachments stays as the plain count
-- rule; a required slot is satisfied only by a file uploaded into that slot.
--
-- Signature placements: a type says where a signature is printed on its form —
-- for a role or for one named person, at the header, the footer, a named form
-- field, or the approvals table (the default when nothing is configured).
--
-- A cycle stage may be held by one named employee instead of a role: the node on
-- the canvas carries the person, workflow_steps carries assignee_user_id, and
-- role_code is then null. The generated stage rules follow: a person stage
-- generates a person allow, never a role allow that would open it to a whole role.
--
-- An all-factories role (all_sites) must reach every factory: the flag alone
-- granted nothing, so the visibility capability is written into its bundle and
-- its generated rule here, and role-service keeps the two in step from now on.

ALTER TABLE document_types ADD COLUMN attachment_slots jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE document_types ADD COLUMN signature_placements jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE attachments ADD COLUMN slot_key text;

ALTER TABLE workflow_steps ADD COLUMN assignee_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE workflow_steps ALTER COLUMN role_code DROP NOT NULL;
ALTER TABLE workflow_steps ADD CONSTRAINT workflow_steps_holder_check
  CHECK (role_code IS NOT NULL OR assignee_user_id IS NOT NULL);

CREATE OR REPLACE FUNCTION flow_refresh_stage_rules(wf uuid) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM access_rules WHERE resource_step_id IN (SELECT id FROM workflow_steps WHERE workflow_id = wf);

  -- The role the stage names holds it, when the stage is a role stage.
  INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, resource_step_id, effect, origin, note)
  SELECT 'step:' || ws.id::text || ':role:' || ws.role_code, 'role', ws.role_code, 'documents.approve', 'step', ws.id,
         'allow', 'generated', 'Stage ' || ws.step_no || ' of the ' || w.code || ' cycle is held by this role'
  FROM workflow_steps ws JOIN workflows w ON w.id = ws.workflow_id
  WHERE ws.workflow_id = wf AND ws.assignee_user_id IS NULL AND ws.role_code IS NOT NULL;

  -- A stage given to one named employee is held by that employee alone.
  INSERT INTO access_rules (code, subject_kind, subject_user_id, action, resource_kind, resource_step_id, effect, origin, note)
  SELECT 'step:' || ws.id::text || ':person:' || ws.assignee_user_id::text, 'person', ws.assignee_user_id,
         'documents.approve', 'step', ws.id, 'allow', 'generated',
         'Stage ' || ws.step_no || ' of the ' || w.code || ' cycle is held by this named person'
  FROM workflow_steps ws JOIN workflows w ON w.id = ws.workflow_id
  WHERE ws.workflow_id = wf AND ws.assignee_user_id IS NOT NULL;

  -- Everybody else is refused here, and the refusal says which stage it is.
  INSERT INTO access_rules (code, subject_kind, action, resource_kind, resource_step_id, effect, origin, note)
  SELECT 'step:' || ws.id::text || ':everyone', 'everyone', 'documents.approve', 'step', ws.id, 'deny', 'generated',
         CASE WHEN ws.assignee_user_id IS NOT NULL
              THEN 'Stage ' || ws.step_no || ' of the ' || w.code || ' cycle is for its named holder'
              ELSE 'Stage ' || ws.step_no || ' of the ' || w.code || ' cycle is for the ' || ws.role_code || ' role' END
  FROM workflow_steps ws JOIN workflows w ON w.id = ws.workflow_id
  WHERE ws.workflow_id = wf;
END $$;

SELECT flow_refresh_stage_rules(id) FROM workflows;

-- All-factories roles reach both factories, in the bundle and in the rules.
INSERT INTO role_capabilities (role_code, capability)
SELECT code, 'visibility.otherFactories' FROM roles WHERE all_sites
ON CONFLICT DO NOTHING;

INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin, note)
SELECT 'cap:visibility.otherFactories:role:' || code, 'role', code, 'visibility.otherFactories',
       'global', 'allow', 'generated', 'Held by the position role by default'
FROM roles WHERE all_sites
ON CONFLICT (code) DO NOTHING;
