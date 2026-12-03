-- Per-factory scope for capability overrides: an override can target one factory
-- (site_id) or stay global (the zero uuid sentinel, which keeps the old rows valid).
-- No foreign key on site_id: the sentinel is not a row in sites; the app validates real sites.
ALTER TABLE user_capabilities
  ADD COLUMN site_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000';

ALTER TABLE user_capabilities DROP CONSTRAINT user_capabilities_pkey;
ALTER TABLE user_capabilities ADD PRIMARY KEY (user_id, capability, site_id);
