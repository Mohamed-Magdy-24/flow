-- 073: a capability no position role holds still gets a rule, so a refusal can name one.
--
-- Nine capabilities in the catalog are held by no role and by no one by default: they exist to be
-- granted to one person on the access screen. With no rule at all, refusing them said "no matching
-- rule", which reads like the person did something wrong rather than like the capability being
-- closed by default. Each gets one generated deny for everyone, and a grant on the access screen
-- beats it, because a rule on the person is more specific than a rule on everyone.
--
-- This is written from whatever the catalog is missing rather than from a fixed list, so an install
-- that has drifted for another reason is healed by the same migration.
--
-- The number on this file is provisional: the build lead assigns migration numbers at merge.

INSERT INTO access_rules (code, subject_kind, action, resource_kind, effect, origin, note)
SELECT 'cap:' || a.code || ':everyone:deny', 'everyone', a.code, 'global', 'deny', 'generated',
       'No position role holds this by default; it is granted to one person on the access screen'
FROM access_actions a
WHERE a.requires_rule
  AND NOT EXISTS (SELECT 1 FROM access_rules r WHERE r.action = a.code);
