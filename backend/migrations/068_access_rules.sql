-- 066: one rules table, and the migration that writes today's behaviour into it as rules.
--
-- A rule is (subject, action, resource, condition, effect). Every check in the product reads this
-- table; nothing gets through without a rule. See docs/ACCESS_RULES.md for the model and for the
-- single order the evaluation uses.
--
-- This migration changes nothing visible. It writes the checks the product makes today as rules:
--   * the capability catalog: one rule per position role that holds a capability, and one rule on
--     everyone for a capability every signed-in account holds;
--   * every per-person allow and deny set on the access screen, with its factory, department and
--     expiry;
--   * every paper right granted on the access screen (create, receive, print, send);
--   * the factory each account is assigned to, as its own rule, so factory scope is a resource
--     like any other instead of a special case in the code.
-- From here on the database keeps those rules true: a trigger on each source table rewrites the
-- generated rules of the account that changed, so the access screens and the rules cannot drift.

CREATE TABLE access_rules (
  id                            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Stable identity. A generated rule keeps its code across rewrites; a manual rule is cited by it.
  code                          text NOT NULL UNIQUE CHECK (length(code) BETWEEN 1 AND 200),
  subject_kind                  text NOT NULL CHECK (subject_kind IN ('person', 'role', 'department', 'factory', 'everyone')),
  subject_user_id               uuid REFERENCES users(id) ON DELETE CASCADE,
  -- A position role code from the enumerated set the code and the database both know (see 032).
  subject_role_code             text,
  subject_site_id               uuid REFERENCES sites(id) ON DELETE CASCADE,
  subject_department_id         uuid REFERENCES departments(id) ON DELETE CASCADE,
  -- A verb the product performs, from the action catalog; '*' covers every action on the resource.
  action                        text NOT NULL CHECK (action = '*' OR length(action) BETWEEN 1 AND 60),
  resource_kind                 text NOT NULL CHECK (resource_kind IN ('global', 'factory', 'ownFactories', 'department', 'ownDepartment', 'documentType', 'paper', 'field', 'report', 'screen', 'route')),
  resource_site_id              uuid REFERENCES sites(id) ON DELETE CASCADE,
  resource_department_id        uuid REFERENCES departments(id) ON DELETE CASCADE,
  resource_document_type_id     uuid REFERENCES document_types(id) ON DELETE CASCADE,
  resource_paper_id             uuid REFERENCES documents(id) ON DELETE CASCADE,
  -- The field key, the report key or the screen key, when the resource is one of those.
  resource_name                 text CHECK (resource_name IS NULL OR length(resource_name) BETWEEN 1 AND 80),
  resource_counterpart_site_id  uuid REFERENCES sites(id) ON DELETE CASCADE,
  -- The paper's own values, the time and the person's attributes a rule reads before it applies.
  condition                     jsonb CHECK (condition IS NULL OR jsonb_typeof(condition) = 'object'),
  effect                        text NOT NULL CHECK (effect IN ('allow', 'deny')),
  -- Orders rules that are otherwise equal. Never the only thing that decides: see the documented order.
  priority                      int NOT NULL DEFAULT 0 CHECK (priority BETWEEN -1000 AND 1000),
  expires_at                    timestamptz,
  -- 'generated' rules are written from the access screens by flow_refresh_person_rules; 'manual'
  -- rules are written on the rules screen and survive every regeneration.
  origin                        text NOT NULL DEFAULT 'manual' CHECK (origin IN ('generated', 'manual')),
  note                          text CHECK (note IS NULL OR length(note) <= 400),
  created_by                    uuid REFERENCES users(id),
  created_at                    timestamptz NOT NULL DEFAULT now(),
  updated_at                    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT access_rules_role_code_check CHECK (subject_role_code IS NULL OR subject_role_code IN (
    'standard_user', 'dept_manager', 'factory_manager', 'accounts_admin', 'accountant',
    'accounts_supervisor', 'accounts_manager', 'finance_manager', 'treasury_manager',
    'treasury_officer', 'cfo', 'gm', 'purchasing_manager', 'purchasing_officer',
    'system_admin', 'administrator')),
  CONSTRAINT access_rules_subject_shape CHECK (
    (subject_kind = 'person'     AND subject_user_id IS NOT NULL AND subject_role_code IS NULL AND subject_site_id IS NULL AND subject_department_id IS NULL)
    OR (subject_kind = 'role'        AND subject_user_id IS NULL AND subject_role_code IS NOT NULL AND subject_site_id IS NULL AND subject_department_id IS NULL)
    OR (subject_kind = 'department'  AND subject_user_id IS NULL AND subject_role_code IS NULL AND subject_site_id IS NULL AND subject_department_id IS NOT NULL)
    OR (subject_kind = 'factory'     AND subject_user_id IS NULL AND subject_role_code IS NULL AND subject_site_id IS NOT NULL AND subject_department_id IS NULL)
    OR (subject_kind = 'everyone'    AND subject_user_id IS NULL AND subject_role_code IS NULL AND subject_site_id IS NULL AND subject_department_id IS NULL)
  ),
  CONSTRAINT access_rules_resource_shape CHECK (
    (resource_kind IN ('global', 'ownFactories', 'ownDepartment')
       AND resource_site_id IS NULL AND resource_department_id IS NULL AND resource_document_type_id IS NULL
       AND resource_paper_id IS NULL AND resource_name IS NULL AND resource_counterpart_site_id IS NULL)
    OR (resource_kind = 'factory'
       AND resource_site_id IS NOT NULL AND resource_department_id IS NULL AND resource_document_type_id IS NULL
       AND resource_paper_id IS NULL AND resource_name IS NULL AND resource_counterpart_site_id IS NULL)
    OR (resource_kind = 'department'
       AND resource_department_id IS NOT NULL AND resource_site_id IS NULL AND resource_document_type_id IS NULL
       AND resource_paper_id IS NULL AND resource_name IS NULL AND resource_counterpart_site_id IS NULL)
    OR (resource_kind = 'documentType'
       AND resource_document_type_id IS NOT NULL AND resource_site_id IS NULL AND resource_department_id IS NULL
       AND resource_paper_id IS NULL AND resource_name IS NULL AND resource_counterpart_site_id IS NULL)
    OR (resource_kind = 'paper'
       AND resource_paper_id IS NOT NULL AND resource_site_id IS NULL AND resource_department_id IS NULL
       AND resource_document_type_id IS NULL AND resource_name IS NULL AND resource_counterpart_site_id IS NULL)
    OR (resource_kind IN ('field', 'report', 'screen')
       AND resource_name IS NOT NULL AND resource_site_id IS NULL AND resource_department_id IS NULL
       AND resource_document_type_id IS NULL AND resource_paper_id IS NULL AND resource_counterpart_site_id IS NULL)
    OR (resource_kind = 'route'
       AND resource_site_id IS NOT NULL AND resource_counterpart_site_id IS NOT NULL
       AND resource_counterpart_site_id <> resource_site_id AND resource_department_id IS NULL
       AND resource_document_type_id IS NULL AND resource_paper_id IS NULL AND resource_name IS NULL)
  )
);

-- Reading the rules that can apply to one person, in the order the evaluation needs them.
CREATE INDEX access_rules_person_idx     ON access_rules (subject_user_id) WHERE subject_user_id IS NOT NULL;
CREATE INDEX access_rules_role_idx       ON access_rules (subject_role_code) WHERE subject_role_code IS NOT NULL;
CREATE INDEX access_rules_department_idx ON access_rules (subject_department_id) WHERE subject_department_id IS NOT NULL;
CREATE INDEX access_rules_site_idx       ON access_rules (subject_site_id) WHERE subject_site_id IS NOT NULL;
CREATE INDEX access_rules_action_idx     ON access_rules (action, effect);

-- The capability catalog as rules. One row per position role that holds a capability by default.
INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin, note)
SELECT 'cap:' || v.action || ':role:' || v.role_code, 'role', v.role_code, v.action, 'global', 'allow', 'generated',
       'Held by the position role by default'
FROM (VALUES
  ('documents.pay', 'treasury_officer'),
  ('documents.pay', 'treasury_manager'),
  ('documents.pay', 'cfo'),
  ('documents.purchase', 'purchasing_manager'),
  ('documents.purchase', 'cfo'),
  ('documents.purchase', 'gm'),
  ('documents.cancel', 'cfo'),
  ('documents.cancel', 'gm'),
  ('documents.openReceipts', 'finance_manager'),
  ('documents.openReceipts', 'accounts_manager'),
  ('documents.openReceipts', 'accounts_admin'),
  ('documents.openReceipts', 'accounts_supervisor'),
  ('documents.openReceipts', 'accountant'),
  ('documents.openReceipts', 'cfo'),
  ('documents.openReceipts', 'gm'),
  ('visibility.otherFactories', 'cfo'),
  ('visibility.otherFactories', 'administrator'),
  ('visibility.otherFactories', 'gm'),
  ('reports.dashboards', 'finance_manager'),
  ('reports.dashboards', 'cfo'),
  ('reports.dashboards', 'gm'),
  ('reports.export', 'finance_manager'),
  ('reports.export', 'cfo'),
  ('reports.export', 'gm'),
  ('communication.dmAnyone', 'system_admin'),
  ('communication.dmAnyone', 'cfo'),
  ('communication.dmAnyone', 'administrator'),
  ('communication.dmAnyone', 'gm'),
  ('communication.dmAnyone', 'accounts_admin'),
  ('communication.dmAnyone', 'finance_manager'),
  ('communication.dmAnyone', 'dept_manager'),
  ('communication.dmAnyone', 'factory_manager'),
  ('communication.dmAnyone', 'purchasing_manager'),
  ('communication.dmCrossSite', 'system_admin'),
  ('communication.dmCrossSite', 'cfo'),
  ('communication.dmCrossSite', 'administrator'),
  ('communication.dmCrossSite', 'gm'),
  ('communication.moderate', 'accounts_admin'),
  ('communication.moderate', 'cfo'),
  ('communication.moderate', 'administrator'),
  ('communication.moderate', 'gm'),
  ('admin.access', 'finance_manager'),
  ('admin.access', 'cfo'),
  ('admin.access', 'gm'),
  ('admin.access', 'administrator'),
  ('admin.userRoles', 'cfo'),
  ('admin.userRoles', 'gm'),
  ('admin.userRoles', 'administrator'),
  ('admin.factories', 'cfo'),
  ('admin.factories', 'administrator'),
  ('admin.documentTypes', 'cfo'),
  ('admin.documentTypes', 'gm'),
  ('admin.documentTypes', 'administrator'),
  ('admin.budgets', 'cfo'),
  ('admin.budgets', 'gm'),
  ('admin.delegations', 'accounts_admin'),
  ('admin.delegations', 'cfo'),
  ('admin.delegations', 'system_admin'),
  ('admin.audit', 'cfo'),
  ('admin.audit', 'gm'),
  ('admin.audit', 'administrator'),
  ('tracking.view', 'cfo'),
  ('tracking.view', 'administrator'),
  ('tracking.view', 'gm'),
  ('tracking.view', 'system_admin'),
  ('tracking.view', 'accounts_admin'),
  ('tracking.view', 'accounts_manager'),
  ('tracking.view', 'finance_manager'),
  ('tracking.paper', 'cfo'),
  ('tracking.paper', 'administrator'),
  ('tracking.paper', 'gm'),
  ('tracking.paper', 'system_admin'),
  ('tracking.paper', 'accounts_admin'),
  ('tracking.paper', 'accounts_manager'),
  ('tracking.paper', 'finance_manager'),
  ('archive.view', 'accounts_admin'),
  ('archive.view', 'accountant'),
  ('archive.view', 'accounts_supervisor'),
  ('archive.view', 'accounts_manager'),
  ('archive.view', 'finance_manager'),
  ('archive.view', 'treasury_manager'),
  ('archive.view', 'treasury_officer'),
  ('archive.view', 'cfo'),
  ('archive.view', 'administrator'),
  ('archive.view', 'gm'),
  ('archive.view', 'system_admin'),
  ('archive.upload', 'accounts_admin'),
  ('archive.upload', 'finance_manager'),
  ('archive.upload', 'cfo'),
  ('archive.upload', 'administrator'),
  ('archive.upload', 'gm'),
  ('archive.upload', 'system_admin'),
  ('archive.crossSearch', 'accounts_admin'),
  ('archive.crossSearch', 'finance_manager'),
  ('archive.crossSearch', 'cfo'),
  ('archive.crossSearch', 'administrator'),
  ('archive.crossSearch', 'gm'),
  ('archive.crossSearch', 'system_admin'),
  ('archive.delete', 'cfo'),
  ('archive.delete', 'administrator'),
  ('archive.delete', 'gm'),
  ('archive.delete', 'system_admin'),
  ('archive.manage', 'cfo'),
  ('archive.manage', 'administrator'),
  ('archive.manage', 'gm'),
  ('reports.view.summary', 'finance_manager'),
  ('reports.view.summary', 'cfo'),
  ('reports.view.summary', 'gm'),
  ('reports.download.summary', 'finance_manager'),
  ('reports.download.summary', 'cfo'),
  ('reports.download.summary', 'gm'),
  ('archive.download', 'accounts_admin'),
  ('archive.download', 'accountant'),
  ('archive.download', 'accounts_supervisor'),
  ('archive.download', 'accounts_manager'),
  ('archive.download', 'finance_manager'),
  ('archive.download', 'treasury_manager'),
  ('archive.download', 'treasury_officer'),
  ('archive.download', 'cfo'),
  ('archive.download', 'administrator'),
  ('archive.download', 'gm'),
  ('archive.download', 'system_admin'),
  ('tracking.crossSite', 'cfo'),
  ('tracking.crossSite', 'administrator'),
  ('tracking.crossSite', 'gm'),
  ('tracking.reminders', 'cfo'),
  ('tracking.reminders', 'administrator'),
  ('tracking.reminders', 'gm'),
  ('tracking.reminders', 'system_admin'),
  ('tracking.reminders', 'accounts_admin'),
  ('tracking.reminders', 'accounts_manager'),
  ('tracking.reminders', 'finance_manager'),
  ('users.suspend', 'cfo'),
  ('users.suspend', 'administrator'),
  ('users.suspend', 'gm'),
  ('users.delete', 'administrator'),
  ('users.resetPassword', 'cfo'),
  ('users.resetPassword', 'administrator'),
  ('users.resetPassword', 'gm'),
  ('users.resetPassword', 'system_admin'),
  ('security.sessions', 'cfo'),
  ('security.sessions', 'administrator'),
  ('security.sessions', 'gm'),
  ('security.sessions', 'system_admin'),
  ('security.breakGlass', 'cfo'),
  ('security.breakGlass', 'administrator'),
  ('communication.announce', 'cfo'),
  ('communication.announce', 'administrator'),
  ('communication.announce', 'gm'),
  ('reports.monitoring', 'finance_manager'),
  ('reports.monitoring', 'cfo'),
  ('reports.monitoring', 'gm'),
  ('reports.monitoring', 'administrator'),
  ('admin.integrations', 'cfo'),
  ('admin.integrations', 'gm'),
  ('admin.integrations', 'administrator'),
  ('admin.configTransfer', 'cfo'),
  ('admin.configTransfer', 'gm'),
  ('admin.configTransfer', 'administrator')
) AS v(action, role_code);

-- A capability every signed-in account holds, unless a rule on the person refuses it.
INSERT INTO access_rules (code, subject_kind, action, resource_kind, effect, origin, note)
SELECT 'cap:' || v.action || ':everyone', 'everyone', v.action, 'global', 'allow', 'generated',
       'Held by every signed-in account'
FROM (VALUES
  ('documents.create'),
  ('documents.approve'),
  ('documents.exportPdf'),
  ('files.upload'),
  ('files.download'),
  ('visibility.pipeline'),
  ('reports.export'),
  ('communication.chat'),
  ('communication.dm'),
  ('departments.viewOwn'),
  ('reports.view.summary'),
  ('reports.download.summary'),
  ('documents.viewCreator'),
  ('documents.viewHandlers'),
  ('approvals.bulkApprove'),
  ('archive.download'),
  ('users.viewDirectory'),
  ('sites.viewDirectory'),
  ('security.ownAudit'),
  ('delegations.selfRequest')
) AS v(action);

-- One function writes the generated rules of one account from the three tables that grant them.
-- It runs inside the transaction that changed them, so a grant and its rule commit together.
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
END $$;

CREATE OR REPLACE FUNCTION flow_person_rules_trigger() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM flow_refresh_person_rules(OLD.user_id);
  ELSE
    PERFORM flow_refresh_person_rules(NEW.user_id);
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER user_capabilities_access_rules AFTER INSERT OR UPDATE OR DELETE ON user_capabilities
  FOR EACH ROW EXECUTE FUNCTION flow_person_rules_trigger();
CREATE TRIGGER paper_permissions_access_rules AFTER INSERT OR UPDATE OR DELETE ON paper_permissions
  FOR EACH ROW EXECUTE FUNCTION flow_person_rules_trigger();
CREATE TRIGGER user_sites_access_rules AFTER INSERT OR UPDATE OR DELETE ON user_sites
  FOR EACH ROW EXECUTE FUNCTION flow_person_rules_trigger();

-- Write the rules of every account that already exists.
SELECT flow_refresh_person_rules(id) FROM users;
