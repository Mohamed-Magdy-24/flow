-- Delegations made before factories were kept apart: end any whose two people share no factory, so authority stops crossing factories.
-- The rows stay, so the history is kept; only their end time moves to now.
UPDATE delegations g SET ends_at = now()
WHERE g.ends_at > now()
  AND NOT EXISTS (SELECT 1 FROM user_sites a JOIN user_sites b ON b.site_id = a.site_id
                  WHERE a.user_id = g.delegator_id AND b.user_id = g.delegate_id);
