-- 082: creating a document must name its type, and the normal-user role still never creates on its own.
--
-- Creating a paper is the one action in this system that carries money, so a create grant that does
-- not name a type is a wildcard over it. It grants nothing, the refusal says so in those words, and
-- the database refuses to store such a rule at all - so it cannot be created by accident.
--
-- The rules also now say what the column said: a standard_user role never creates on the strength of
-- a role on the type. Without that, every account in the installation gained every paper type on the
-- day creation started being decided by rules.
--
-- The number on this file is provisional: the build lead assigns migration numbers at merge.

CREATE OR REPLACE FUNCTION flow_refresh_person_rules(uid uuid) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  global_scope constant uuid := '00000000-0000-0000-0000-000000000000';
BEGIN
  -- A cascade from a deleted account fires the triggers below after the account row is gone.
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = uid) THEN
    RETURN;
  END IF;

  DELETE FROM access_rules
   WHERE origin = 'generated' AND subject_kind = 'person' AND subject_user_id = uid;

  -- The factory the account is assigned to.
  INSERT INTO access_rules (code, subject_kind, subject_user_id, action, resource_kind, resource_site_id, effect, origin, note)
  SELECT 'factory:' || us.user_id::text || ':' || us.site_id::text, 'person', us.user_id, 'factory.access', 'factory',
         us.site_id, 'allow', 'generated', 'The factory this account is assigned to'
  FROM user_sites us
  WHERE us.user_id = uid;

  -- Every allow and deny set on the access screen, with its factory, department and expiry.
  INSERT INTO access_rules (code, subject_kind, subject_user_id, action, resource_kind, resource_site_id,
                            resource_department_id, effect, expires_at, origin, note)
  SELECT 'override:' || uc.user_id::text || ':' || uc.capability || ':'
           || CASE WHEN uc.site_id = global_scope THEN 'all' ELSE uc.site_id::text END || ':'
           || CASE WHEN uc.department_id = global_scope THEN '-' ELSE uc.department_id::text END || ':'
           || uc.effect,
         'person', uc.user_id, uc.capability,
         CASE WHEN uc.site_id <> global_scope THEN 'factory'
              WHEN uc.department_id <> global_scope THEN 'department'
              ELSE 'global' END,
         NULLIF(uc.site_id, global_scope), NULLIF(uc.department_id, global_scope),
         uc.effect, uc.expires_at, 'generated', 'Set on the access screen'
  FROM user_capabilities uc
  WHERE uc.user_id = uid;

  -- Every paper right granted on the access screen.
  INSERT INTO access_rules (code, subject_kind, subject_user_id, action, resource_kind, resource_site_id,
                            resource_counterpart_site_id, effect, origin, note)
  SELECT 'paper:' || p.user_id::text || ':' || p.permission || ':' || p.site_id::text || ':'
           || COALESCE(p.counterpart_site_id::text, '-'),
         'person', p.user_id, p.permission,
         CASE WHEN p.counterpart_site_id IS NULL THEN 'factory' ELSE 'route' END,
         p.site_id, p.counterpart_site_id, 'allow', 'generated', 'A paper right granted on the access screen'
  FROM paper_permissions p
  WHERE p.user_id = uid;

  -- Every paper type this account may raise: through a role the type names, or through a grant
  -- made to the person on the access screen. The two ways are one rule on the type.
  INSERT INTO access_rules (code, subject_kind, subject_user_id, action, resource_kind, resource_document_type_id,
                            effect, origin, note)
  SELECT 'create:' || uid::text || ':' || t.id::text, 'person', uid, 'documents.create', 'documentType', t.id,
         'allow', 'generated', 'A paper type this account may raise'
  FROM document_types t
  WHERE t.creator_roles && (SELECT COALESCE(array_agg(r.code), '{}')
                              FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                             WHERE ur.user_id = uid AND r.code <> 'standard_user')
     OR EXISTS (SELECT 1 FROM user_type_grants g WHERE g.user_id = uid AND g.doc_type_id = t.id);
END $$;

CREATE OR REPLACE FUNCTION flow_create_rule_names_type() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  -- An allow that grants create without naming a type is a wildcard over the action that carries
  -- money. A deny is a refusal, not a grant, and read-only mode writes exactly that, so only an
  -- allow is refused here.
  IF NEW.effect = 'allow' AND NEW.action = 'documents.create' AND NEW.resource_kind <> 'documentType' THEN
    RAISE EXCEPTION 'Creating a document must name its type: a rule that grants create without naming a type grants nothing.';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER access_rules_create_names_type BEFORE INSERT OR UPDATE ON access_rules
  FOR EACH ROW EXECUTE FUNCTION flow_create_rule_names_type();

SELECT flow_refresh_person_rules(id) FROM users;
