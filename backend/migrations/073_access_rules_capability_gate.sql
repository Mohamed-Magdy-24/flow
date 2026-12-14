-- 072: a capability cannot exist without its rules, and a rule cannot name an action nobody knows.
--
-- A capability with no rule is silently dead: the engine reads access_rules and nothing else, so
-- the capability is refused to everyone, including the roles that hold it, and the refusal says
-- "no matching rule" - which reads like the person did something wrong. ETA hit exactly this with
-- three capabilities merged in one night. The deferred trigger below makes the state unwritable:
-- the migration that adds a capability must add its rules in the same transaction, and if it does
-- not, the commit fails and names the capability.
--
-- The number on this file is provisional: the build lead assigns migration numbers at merge.

CREATE TABLE access_actions (
  code          text PRIMARY KEY,
  area          text NOT NULL DEFAULT 'unknown',
  -- True for the capabilities the catalog holds: each one must have at least one rule.
  requires_rule boolean NOT NULL DEFAULT false
);

-- Everything the rules already name stays known, so no existing rule is refused by the trigger below.
INSERT INTO access_actions (code, requires_rule)
SELECT DISTINCT action, false FROM access_rules WHERE action <> '*';

-- The actions the engine writes itself, which are not capabilities: reaching a factory, and the four
-- paper rights granted factory by factory. They carry no catalog entry and need no rules of their own.
INSERT INTO access_actions (code, area, requires_rule) VALUES
  ('factory.access', 'visibility', false),
  ('papers.create', 'documents', false),
  ('papers.receive', 'documents', false),
  ('papers.print', 'documents', false),
  ('papers.send', 'documents', false)
ON CONFLICT (code) DO NOTHING;

-- The capability catalog.
INSERT INTO access_actions (code, area, requires_rule) VALUES
  ('access.rules.manage', 'admin', true),
  ('access.rules.view', 'admin', true),
  ('admin.access', 'admin', true),
  ('admin.audit', 'admin', true),
  ('admin.budgets', 'admin', true),
  ('admin.configTransfer', 'admin', true),
  ('admin.delegations', 'admin', true),
  ('admin.documentTypes', 'admin', true),
  ('admin.factories', 'admin', true),
  ('admin.integrations', 'admin', true),
  ('admin.userRoles', 'admin', true),
  ('approvals.bulkApprove', 'approvals', true),
  ('approvals.reassign', 'approvals', true),
  ('archive.crossSearch', 'archive', true),
  ('archive.delete', 'archive', true),
  ('archive.download', 'archive', true),
  ('archive.manage', 'archive', true),
  ('archive.upload', 'archive', true),
  ('archive.view', 'archive', true),
  ('communication.announce', 'communication', true),
  ('communication.chat', 'communication', true),
  ('communication.dm', 'communication', true),
  ('communication.dmAnyone', 'communication', true),
  ('communication.dmCrossSite', 'communication', true),
  ('communication.moderate', 'communication', true),
  ('delegations.selfRequest', 'delegations', true),
  ('departments.viewAll', 'visibility', true),
  ('departments.viewOwn', 'visibility', true),
  ('departments.viewSpecific', 'visibility', true),
  ('documents.approve', 'documents', true),
  ('documents.cancel', 'documents', true),
  ('documents.create', 'documents', true),
  ('documents.createOnBehalf', 'documents', true),
  ('documents.deleteDraft', 'documents', true),
  ('documents.editAfterSubmit', 'documents', true),
  ('documents.exportPdf', 'documents', true),
  ('documents.forward', 'documents', true),
  ('documents.openReceipts', 'documents', true),
  ('documents.pay', 'documents', true),
  ('documents.purchase', 'documents', true),
  ('documents.relay', 'documents', true),
  ('documents.viewCreator', 'documents', true),
  ('documents.viewHandlers', 'documents', true),
  ('files.download', 'files', true),
  ('files.downloadBulk', 'files', true),
  ('files.upload', 'files', true),
  ('reports.dashboards', 'reports', true),
  ('reports.download.summary', 'reports', true),
  ('reports.export', 'reports', true),
  ('reports.monitoring', 'reports', true),
  ('reports.view.summary', 'reports', true),
  ('security.breakGlass', 'security', true),
  ('security.ownAudit', 'security', true),
  ('security.sessions', 'security', true),
  ('sites.viewDirectory', 'visibility', true),
  ('tracking.crossSite', 'tracking', true),
  ('tracking.paper', 'tracking', true),
  ('tracking.reminders', 'tracking', true),
  ('tracking.transfer', 'tracking', true),
  ('tracking.view', 'tracking', true),
  ('users.delete', 'users', true),
  ('users.resetPassword', 'users', true),
  ('users.suspend', 'users', true),
  ('users.viewDirectory', 'users', true),
  ('visibility.otherFactories', 'visibility', true),
  ('visibility.pipeline', 'visibility', true)
ON CONFLICT (code) DO UPDATE SET area = EXCLUDED.area, requires_rule = true;

-- The relay right was a role read in authorization.ts until this change; it is a capability now, and
-- a capability gets its rules in the same migration that adds it.
INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin, note)
SELECT 'cap:documents.relay:role:accounts_admin', 'role', 'accounts_admin', 'documents.relay', 'global', 'allow',
       'generated', 'Held by the position role by default'
WHERE NOT EXISTS (SELECT 1 FROM access_rules WHERE code = 'cap:documents.relay:role:accounts_admin');

-- A capability with no rule cannot be committed.
CREATE OR REPLACE FUNCTION flow_capability_needs_rule() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM access_rules WHERE action = NEW.code) THEN
    RAISE EXCEPTION 'Capability % has no rule. Add its rules in the same migration that adds the capability.', NEW.code;
  END IF;
  RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER access_actions_need_rule
  AFTER INSERT OR UPDATE OF requires_rule ON access_actions
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  WHEN (NEW.requires_rule)
  EXECUTE FUNCTION flow_capability_needs_rule();

-- A rule cannot name an action nobody knows: it could never match, so it would deny silently.
CREATE OR REPLACE FUNCTION flow_rule_names_known_action() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.action <> '*' AND NOT EXISTS (SELECT 1 FROM access_actions WHERE code = NEW.action) THEN
    RAISE EXCEPTION 'A rule names the action %, which the capability catalog does not know.', NEW.action;
  END IF;
  -- A BEFORE trigger returns the row it wants written: NULL here would cancel every rule insert.
  RETURN NEW;
END $$;

CREATE TRIGGER access_rules_known_action BEFORE INSERT OR UPDATE OF action ON access_rules
  FOR EACH ROW EXECUTE FUNCTION flow_rule_names_known_action();
