-- An inbound integration may fill a paper's fields, but only a draft's approver fields and only a
-- reference field after that. The mapping target has to be storable before any of that can be refused
-- or allowed, so the target list grows by one. Nothing about status changes: 'change_status' stays in
-- the list only so a stored mapping of that shape can be refused with a reason instead of failing
-- silently.
ALTER TABLE integration_mappings DROP CONSTRAINT IF EXISTS integration_mappings_target_kind_check;
ALTER TABLE integration_mappings ADD CONSTRAINT integration_mappings_target_kind_check
  CHECK (target_kind IN ('create_document', 'update_fields', 'change_status'));
