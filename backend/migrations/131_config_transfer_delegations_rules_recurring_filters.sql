-- 131: delegations, manual access rules, recurring papers and saved
-- filters join the configuration file (#59).
--
-- The change ledger's entity check names every kind a configuration
-- file can carry (migrations 125/128/129/130); delegation, access_rule,
-- recurring_paper and saved_filter join that list, or recording an
-- applied import that landed one would violate the check and roll the
-- whole import back.
ALTER TABLE config_transfer_changes
  DROP CONSTRAINT IF EXISTS config_transfer_changes_entity_check;
ALTER TABLE config_transfer_changes
  ADD CONSTRAINT config_transfer_changes_entity_check
  CHECK (entity IN ('factory', 'department', 'cycle', 'document_type',
                    'account', 'access', 'budget', 'archive_policy',
                    'automation', 'eta_tax_code', 'role', 'paper_permission',
                    'delegation', 'access_rule', 'recurring_paper', 'saved_filter'));
