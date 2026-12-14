-- 068: a hard deny, and the field-level rules that leave today's visibility exactly as it is.
--
-- A hard deny is a rule that nobody can be allowed around. It is checked before the documented
-- order, so a rule on the person cannot buy past it. It is for the few things that must never be
-- allowed - a cost field, another department's papers, an export without a named permission - and
-- the rules screen shows it as its own kind of row so a person can see which of their rules cannot
-- be overridden.

ALTER TABLE access_rules
  ADD COLUMN hard_deny boolean NOT NULL DEFAULT false;

ALTER TABLE access_rules
  ADD CONSTRAINT access_rules_hard_deny_check CHECK (hard_deny = false OR effect = 'deny');

-- Field-level control starts where the product is today: every field of a paper an account can open
-- is visible, and so is its amount. A rule can take that away field by field, factory by factory or
-- for one paper, and a hard deny can make a field impossible to reveal.
INSERT INTO access_rules (code, subject_kind, action, resource_kind, effect, origin, note) VALUES
  ('cap:documents.viewField:everyone', 'everyone', 'documents.viewField', 'global', 'allow', 'generated',
   'Every field of a paper the account can open'),
  ('cap:documents.editField:everyone', 'everyone', 'documents.editField', 'global', 'allow', 'generated',
   'Whether a field may be changed is still decided by the paper''s status and its step'),
  ('cap:documents.viewAmount:everyone', 'everyone', 'documents.viewAmount', 'global', 'allow', 'generated',
   'The amount on a paper the account can open'),
  ('cap:automation.read:everyone', 'everyone', 'automation.read', 'global', 'allow', 'generated',
   'The automation engine reads a paper with the fields the account that triggered it may see');
