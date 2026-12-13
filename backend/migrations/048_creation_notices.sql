-- 048: indexes behind the "everyone concerned" notices.
--
-- A new paper tells the people on its route, and a new cycle tells everyone who holds one of its
-- roles. Both look people up by role, which the user_roles primary key (user, role) cannot serve;
-- the notices list also asks whether a paper was already announced, and the paper page looks up
-- its own deadlines by document.
CREATE INDEX IF NOT EXISTS user_roles_role_idx ON user_roles (role_id, user_id);
CREATE INDEX IF NOT EXISTS workflow_steps_role_idx ON workflow_steps (role_code, workflow_id);
CREATE INDEX IF NOT EXISTS notifications_document_event_idx
  ON notifications (document_id, event) WHERE document_id IS NOT NULL;
