-- 069: the rules screen is itself a permission. It is opened with access.rules.view and changed with
-- access.rules.manage, and it starts with the three positions that already own the access screens:
-- the CFO, the GM and the Administrator. Nothing else gets in until a rule says so.

INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin, note) VALUES
  ('cap:access.rules.view:role:cfo', 'role', 'cfo', 'access.rules.view', 'global', 'allow', 'generated', 'Open the rules screen and the why panel'),
  ('cap:access.rules.view:role:gm', 'role', 'gm', 'access.rules.view', 'global', 'allow', 'generated', 'Open the rules screen and the why panel'),
  ('cap:access.rules.view:role:administrator', 'role', 'administrator', 'access.rules.view', 'global', 'allow', 'generated', 'Open the rules screen and the why panel'),
  ('cap:access.rules.manage:role:cfo', 'role', 'cfo', 'access.rules.manage', 'global', 'allow', 'generated', 'Create, edit, disable and order rules'),
  ('cap:access.rules.manage:role:gm', 'role', 'gm', 'access.rules.manage', 'global', 'allow', 'generated', 'Create, edit, disable and order rules'),
  ('cap:access.rules.manage:role:administrator', 'role', 'administrator', 'access.rules.manage', 'global', 'allow', 'generated', 'Create, edit, disable and order rules');
