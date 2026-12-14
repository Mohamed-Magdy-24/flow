-- The Administrator opens the dashboards and sets the budgets.
--
-- On a clean install the Administrator is the only account that exists, so a catalog that leaves
-- them out of these two gives the person who just finished setting the product up a home page with
-- no dashboard and a budgets screen that is not there. An administrator sees everything by
-- definition; the rules are what narrow a real person, per person, per factory and per amount.
--
-- Two lines in the catalog, and the rules for them here, because the engine reads access_rules and
-- nothing else: a role added to the catalog without its rule is a role that is still refused.
INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin, note)
SELECT 'cap:' || v.action || ':role:administrator', 'role', 'administrator', v.action, 'global', 'allow', 'generated',
       'Held by the position role by default'
FROM (VALUES
  ('reports.dashboards'),
  -- The two report capabilities share the dashboards role list, so adding the Administrator to that
  -- list adds them here too. The catalog and the rules move together or the suite says so.
  ('reports.export'),
  ('reports.view.summary'),
  ('reports.download.summary'),
  ('admin.budgets')
) AS v(action)
ON CONFLICT (code) DO NOTHING;
