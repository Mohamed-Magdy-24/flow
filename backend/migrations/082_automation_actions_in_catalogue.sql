-- The automation capability and the two actions it answers to are capabilities like any other: they
-- belong in the catalogue the rules engine reads, and the catalog has to state who holds each one by
-- default, or the boot refusal refuses to start. Writing the capability without its rules is what
-- this migration exists to avoid.
INSERT INTO access_actions (code, area, requires_rule) VALUES
  ('admin.automations', 'admin', true),
  ('automation.read', 'documents', true),
  ('automation.write', 'documents', true)
ON CONFLICT (code) DO NOTHING;

-- Configure automations: the three positions that already configure everything else.
INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin, note)
SELECT 'cap:' || v.action || ':role:' || v.role_code, 'role', v.role_code, v.action, 'global', 'allow', 'generated',
       'Held by the position role by default'
FROM (VALUES
  ('admin.automations', 'cfo'),
  ('admin.automations', 'gm'),
  ('admin.automations', 'administrator')
) AS v(action, role_code)
WHERE NOT EXISTS (SELECT 1 FROM access_rules r WHERE r.code = 'cap:' || v.action || ':role:' || v.role_code);

-- Reading and acting through an automation is the paper's own access, not a second grant: the engine
-- reads with the acting account's rules on the paper, which is where the limit belongs.
INSERT INTO access_rules (code, subject_kind, action, resource_kind, effect, origin, note)
SELECT 'cap:' || v.action || ':everyone', 'everyone', v.action, 'global', 'allow', 'generated', v.note
FROM (VALUES
  ('automation.read', 'Everyone, for a paper their own rules let them see'),
  ('automation.write', 'Everyone, for a paper their own rules let them act on')
) AS v(action, note)
WHERE NOT EXISTS (SELECT 1 FROM access_rules r WHERE r.code = 'cap:' || v.action || ':everyone');
