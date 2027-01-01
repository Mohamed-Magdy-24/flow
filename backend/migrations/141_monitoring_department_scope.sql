-- 141: per-person monitoring has a narrow view for every signed-in person.
--
-- His words: "it appears only to Administrator/CFO/GM, or a specific person in the department holding
-- the permission; the normal user sees only who made papers in his department." Until now the screen
-- had one capability and refused everybody else, so a normal user saw a no-access page.
--
-- This adds `reports.monitoring.department`: an allow rule on everyone, which the service narrows to
-- the viewer's own department. The finance team keeps `reports.monitoring` and its wider view, and a
-- rule on a person or a department can still refuse the narrow one - the engine reads rules, and a
-- capability without one is dead (073), so the rule is written here with the capability.

INSERT INTO access_actions (code, area, requires_rule) VALUES
  ('reports.monitoring.department', 'reports', true)
ON CONFLICT (code) DO UPDATE SET area = EXCLUDED.area, requires_rule = true;

INSERT INTO access_rules (code, subject_kind, action, resource_kind, effect, origin, note)
VALUES ('cap:reports.monitoring.department:everyone', 'everyone', 'reports.monitoring.department', 'global',
        'allow', 'generated', 'Held by every signed-in account, narrowed to the person''s own department')
ON CONFLICT (code) DO NOTHING;
