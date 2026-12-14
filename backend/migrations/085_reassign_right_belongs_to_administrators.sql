-- 085: the reassignment right belongs to administrators, not to every signed-in account.
--
-- 079 granted approvals.reassign to everyone, on the reading that what limits it is the paper in
-- front of the person rather than the capability. That reading was wrong in one way that mattered:
-- with the right held by everyone, "the step holder, or the right" describes nobody in particular,
-- and a record that says which of the two grounds was used says "the right" for every hand-over,
-- including a stage holder passing their own stage on. A false audit line is worse than none.
--
-- So the right goes to administrators by default, and to anyone the access screen grants it to. A
-- stage's own holders still hand their stage on without it: the route asks the paper that question.
--
-- The blanket grant is removed only where it still says what the catalog used to say. An installation
-- that granted this capability deliberately - a manual rule, or the blanket rule edited - keeps it.
--
-- The number on this file is provisional: the build lead assigns migration numbers at merge.

DELETE FROM access_rules
 WHERE code = 'cap:approvals.reassign:everyone'
   AND origin = 'generated'
   AND subject_kind = 'everyone'
   AND effect = 'allow'
   AND note = 'Everyone, for the step they hold';

INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin, note)
SELECT 'cap:approvals.reassign:role:administrator', 'role', 'administrator', 'approvals.reassign', 'global', 'allow', 'generated',
       'Held by the position role by default'
WHERE NOT EXISTS (SELECT 1 FROM access_rules r WHERE r.code = 'cap:approvals.reassign:role:administrator');
