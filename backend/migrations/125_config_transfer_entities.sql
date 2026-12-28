-- 125: configuration transfer entities for #59.
--
-- The archive policy joined the configuration file in the 2026-12-28
-- partials slice and automations join it now, but the change ledger's
-- entity check still names only the original seven kinds, so recording
-- an applied import that touched either one violated the check and the
-- whole import rolled back. Widen the check to the kinds the file can
-- actually carry.
ALTER TABLE config_transfer_changes
  DROP CONSTRAINT IF EXISTS config_transfer_changes_entity_check;
ALTER TABLE config_transfer_changes
  ADD CONSTRAINT config_transfer_changes_entity_check
  CHECK (entity IN ('factory', 'department', 'cycle', 'document_type',
                    'account', 'access', 'budget', 'archive_policy',
                    'automation'));
