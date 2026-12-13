-- 054: what one import actually changed, one row per setting, kept after the fact so an import can
-- be read back without re-running it. A dry run writes none of these; it reports them instead.
CREATE TABLE config_transfer_changes (
  id bigserial PRIMARY KEY,
  transfer_id uuid NOT NULL REFERENCES config_transfers(id) ON DELETE CASCADE,
  entity text NOT NULL CHECK (entity IN ('factory', 'department', 'cycle', 'document_type', 'account', 'access', 'budget')),
  -- The natural key the file used: a factory code, "RNF/Finance", "PR", an email, and so on.
  natural_key text NOT NULL,
  action text NOT NULL CHECK (action IN ('created', 'updated', 'unchanged', 'skipped')),
  detail jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX config_transfer_changes_transfer_idx ON config_transfer_changes (transfer_id, entity, action);

-- Import matches a department by its factory and its English name, because a department has no code.
CREATE INDEX departments_site_name_idx ON departments (site_id, lower(name_en));
