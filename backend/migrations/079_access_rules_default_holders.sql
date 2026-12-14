-- 079: the nine capabilities that had no holder say who holds them by default.
--
-- 078 healed the drift with a deny for everyone, which changed nothing functionally: they were
-- refused before and refused after. But nine features nobody can reach without an administrator
-- granting them one at a time is nine dead buttons, so the catalog states an answer for each, and
-- this migration writes those answers as rules. The one that stays closed says so on purpose.
--
-- The number on this file is provisional: the build lead assigns migration numbers at merge.

-- The blanket deny from 078 goes; what replaces it is the catalog's answer.
DELETE FROM access_rules WHERE code LIKE 'cap:%:everyone:deny';

-- Everyone, for the paper in front of them. What limits these is the paper, not the capability:
-- deleting your own unsent draft, forwarding a paper you can see, reassigning the step you hold,
-- handing over the paper you are holding. The check that the person is the right one stays in the
-- route, where the paper is known.
INSERT INTO access_rules (code, subject_kind, action, resource_kind, effect, origin, note)
SELECT 'cap:' || v.action || ':everyone', 'everyone', v.action, 'global', 'allow', 'generated', v.note
FROM (VALUES
  ('documents.deleteDraft', 'Everyone, for their own unsent draft'),
  ('documents.forward', 'Everyone, for a paper they can see'),
  ('approvals.reassign', 'Everyone, for the step they hold'),
  ('tracking.transfer', 'Everyone, for the paper original they hold')
) AS v(action, note)
WHERE NOT EXISTS (SELECT 1 FROM access_rules r WHERE r.code = 'cap:' || v.action || ':everyone');

-- Managers and above.
INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin, note)
SELECT 'cap:' || v.action || ':role:' || v.role_code, 'role', v.role_code, v.action, 'global', 'allow', 'generated',
       'Held by the position role by default'
FROM (VALUES
  ('departments.viewSpecific', 'dept_manager'),
  ('departments.viewAll', 'factory_manager'),
  ('departments.viewAll', 'cfo'),
  ('departments.viewAll', 'gm'),
  ('departments.viewAll', 'administrator'),
  ('documents.createOnBehalf', 'dept_manager'),
  ('documents.createOnBehalf', 'factory_manager'),
  ('documents.createOnBehalf', 'cfo'),
  ('documents.createOnBehalf', 'gm'),
  ('documents.createOnBehalf', 'administrator'),
  ('files.downloadBulk', 'dept_manager'),
  ('files.downloadBulk', 'factory_manager'),
  ('files.downloadBulk', 'finance_manager'),
  ('files.downloadBulk', 'cfo'),
  ('files.downloadBulk', 'gm'),
  ('files.downloadBulk', 'administrator')
) AS v(action, role_code)
WHERE NOT EXISTS (SELECT 1 FROM access_rules r WHERE r.code = 'cap:' || v.action || ':role:' || v.role_code);

-- documents.editAfterSubmit stays closed, and the rule says why rather than leaving it to be guessed.
INSERT INTO access_rules (code, subject_kind, action, resource_kind, effect, origin, note)
SELECT 'cap:documents.editAfterSubmit:everyone', 'everyone', 'documents.editAfterSubmit', 'global', 'deny', 'generated',
       'Held by nobody by default: a controlled exception, granted to one person on the access screen and recorded'
WHERE NOT EXISTS (SELECT 1 FROM access_rules WHERE code = 'cap:documents.editAfterSubmit:everyone');
