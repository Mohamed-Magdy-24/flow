-- Capability overrides always receive their site and department scope from the application
-- (AccountService passes both explicitly; the zero uuid GLOBAL_SITE is set in code, not in the schema).
-- Drop the column defaults so the schema no longer carries that literal. Existing rows are unchanged.
ALTER TABLE user_capabilities
  ALTER COLUMN site_id DROP DEFAULT,
  ALTER COLUMN department_id DROP DEFAULT;
