-- 051: the rights that exist today keep working after they become configurable.
--
-- Before this slice the system decided these by rule: a type grant plus a factory assignment
-- allowed creating, everyone allowed exporting a paper, and the paper-original capability
-- allowed sending and receiving. Each rule is turned into the explicit per-person grants the
-- access screen now edits, so no account loses a right it had the moment this ships.
-- granted_by stays null: nobody granted these, a migration derived them.

-- Creating: every account holding a document type grant, in every factory it is assigned to.
INSERT INTO paper_permissions (user_id, permission, direction, site_id, granted_by)
SELECT DISTINCT g.user_id, 'papers.create', 'site', us.site_id, NULL::uuid
FROM user_type_grants g
JOIN user_sites us ON us.user_id = g.user_id
JOIN users u ON u.id = g.user_id AND u.status = 'active'
ON CONFLICT DO NOTHING;

-- Printing: every active account in the factories it is assigned to, and in every active
-- factory for an account that can already see all of them.
INSERT INTO paper_permissions (user_id, permission, direction, site_id, granted_by)
SELECT DISTINCT u.id, 'papers.print', 'site', s.id, NULL::uuid
FROM users u
JOIN sites s ON s.active
WHERE u.status = 'active'
  AND (EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = s.id)
       OR EXISTS (SELECT 1 FROM user_capabilities uc
                  WHERE uc.user_id = u.id AND uc.capability = 'visibility.otherFactories' AND uc.effect = 'allow'
                    AND uc.site_id = '00000000-0000-0000-0000-000000000000'
                    AND (uc.expires_at IS NULL OR uc.expires_at > now())))
ON CONFLICT DO NOTHING;

-- Sending and receiving: the accounts that held the paper-original capability, by role or by an
-- explicit allow, minus anyone an explicit deny took it from.
WITH holders AS (
  SELECT ur.user_id, us.site_id
  FROM user_roles ur
  JOIN roles r ON r.id = ur.role_id
  JOIN user_sites us ON us.user_id = ur.user_id
  WHERE r.code = ANY (ARRAY['cfo', 'gm', 'administrator', 'system_admin', 'accounts_admin', 'accounts_manager', 'finance_manager'])
  UNION
  SELECT uc.user_id, us.site_id
  FROM user_capabilities uc
  JOIN user_sites us ON us.user_id = uc.user_id
  WHERE uc.capability = 'tracking.paper' AND uc.effect = 'allow'
    AND uc.site_id = '00000000-0000-0000-0000-000000000000'
    AND (uc.expires_at IS NULL OR uc.expires_at > now())
  UNION
  SELECT uc.user_id, uc.site_id
  FROM user_capabilities uc
  WHERE uc.capability = 'tracking.paper' AND uc.effect = 'allow'
    AND uc.site_id <> '00000000-0000-0000-0000-000000000000'
    AND (uc.expires_at IS NULL OR uc.expires_at > now())
), denied AS (
  SELECT user_id, site_id
  FROM user_capabilities
  WHERE capability = 'tracking.paper' AND effect = 'deny'
    AND site_id <> '00000000-0000-0000-0000-000000000000'
  UNION ALL
  SELECT user_id, NULL FROM user_capabilities
  WHERE capability = 'tracking.paper' AND effect = 'deny'
    AND site_id = '00000000-0000-0000-0000-000000000000'
), allowed AS (
  SELECT DISTINCT h.user_id, h.site_id
  FROM holders h
  JOIN users u ON u.id = h.user_id AND u.status = 'active'
  WHERE NOT EXISTS (SELECT 1 FROM denied d WHERE d.user_id = h.user_id AND (d.site_id IS NULL OR d.site_id = h.site_id))
)
INSERT INTO paper_permissions (user_id, permission, direction, site_id, granted_by)
SELECT user_id, 'papers.receive', 'site', site_id, NULL::uuid FROM allowed
ON CONFLICT DO NOTHING;

-- A route right for every factory the account could already send to: the other active factories
-- it is assigned to, or every active factory when it can see all of them.
WITH holders AS (
  SELECT ur.user_id, us.site_id
  FROM user_roles ur
  JOIN roles r ON r.id = ur.role_id
  JOIN user_sites us ON us.user_id = ur.user_id
  WHERE r.code = ANY (ARRAY['cfo', 'gm', 'administrator', 'system_admin', 'accounts_admin', 'accounts_manager', 'finance_manager'])
  UNION
  SELECT uc.user_id, us.site_id
  FROM user_capabilities uc
  JOIN user_sites us ON us.user_id = uc.user_id
  WHERE uc.capability = 'tracking.paper' AND uc.effect = 'allow'
    AND uc.site_id = '00000000-0000-0000-0000-000000000000'
    AND (uc.expires_at IS NULL OR uc.expires_at > now())
  UNION
  SELECT uc.user_id, uc.site_id
  FROM user_capabilities uc
  WHERE uc.capability = 'tracking.paper' AND uc.effect = 'allow'
    AND uc.site_id <> '00000000-0000-0000-0000-000000000000'
    AND (uc.expires_at IS NULL OR uc.expires_at > now())
), denied AS (
  SELECT user_id, site_id
  FROM user_capabilities
  WHERE capability = 'tracking.paper' AND effect = 'deny'
    AND site_id <> '00000000-0000-0000-0000-000000000000'
  UNION ALL
  SELECT user_id, NULL FROM user_capabilities
  WHERE capability = 'tracking.paper' AND effect = 'deny'
    AND site_id = '00000000-0000-0000-0000-000000000000'
), allowed AS (
  SELECT DISTINCT h.user_id, h.site_id
  FROM holders h
  JOIN users u ON u.id = h.user_id AND u.status = 'active'
  WHERE NOT EXISTS (SELECT 1 FROM denied d WHERE d.user_id = h.user_id AND (d.site_id IS NULL OR d.site_id = h.site_id))
)
INSERT INTO paper_permissions (user_id, permission, direction, site_id, counterpart_site_id, granted_by)
SELECT DISTINCT a.user_id, 'papers.send', 'route', a.site_id, t.id, NULL::uuid
FROM allowed a
JOIN sites t ON t.active AND t.id <> a.site_id
WHERE EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = a.user_id AND us.site_id = t.id)
   OR EXISTS (SELECT 1 FROM user_capabilities uc
              WHERE uc.user_id = a.user_id AND uc.capability = 'visibility.otherFactories' AND uc.effect = 'allow'
                AND uc.site_id = '00000000-0000-0000-0000-000000000000'
                AND (uc.expires_at IS NULL OR uc.expires_at > now()))
ON CONFLICT DO NOTHING;
