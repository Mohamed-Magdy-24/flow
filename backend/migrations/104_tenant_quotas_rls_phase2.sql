-- Multi-tenancy phase 2: per-site quotas + RLS policies keyed on the
-- transaction-local GUCs app.user_id / app.site_ids (set by
-- withTransaction from the authenticated principal; see tenant-context.ts).
-- Hybrid model: one shared schema, site_id on tenant rows, RLS as the
-- second wall behind application authorization. No schema-per-tenant:
-- migrations, backups and cross-site roles stay single-path.
--
-- Policy shape: a row is visible when no tenant context is set
-- (bootstrap/jobs/migrations), when the context is '*' (cross-site
-- role), or when its site is in the context list. Once every request
-- path runs inside runWithTenant, flip the empty-context arm off in a
-- follow-up migration; until then this is defense-in-depth, not the
-- only wall, and is documented as such in docs/MULTI_TENANCY.md.

CREATE TABLE IF NOT EXISTS site_quotas (
  site_id uuid PRIMARY KEY REFERENCES sites(id) ON DELETE CASCADE,
  max_users integer CHECK (max_users IS NULL OR max_users > 0),
  max_documents_per_month integer CHECK (max_documents_per_month IS NULL OR max_documents_per_month > 0),
  max_storage_bytes bigint CHECK (max_storage_bytes IS NULL OR max_storage_bytes > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION flow_tenant_visible(row_site uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN coalesce(current_setting('app.site_ids', true), '') = '' THEN true
    WHEN current_setting('app.site_ids', true) = '*' THEN true
    ELSE row_site::text = ANY (string_to_array(current_setting('app.site_ids', true), ','))
  END
$$;

-- Apply to every table that carries a site_id column.
DO $$
DECLARE t record;
BEGIN
  FOR t IN
    SELECT c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables tb
      ON tb.table_name = c.table_name AND tb.table_schema = c.table_schema
    WHERE c.table_schema = 'public' AND c.column_name = 'site_id'
      AND tb.table_type = 'BASE TABLE'
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t.table_name);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t.table_name);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (flow_tenant_visible(site_id)) WITH CHECK (flow_tenant_visible(site_id))',
      t.table_name);
  END LOOP;
END $$;

-- Usage snapshot for quota checks / operator reporting.
CREATE OR REPLACE VIEW site_usage AS
SELECT s.id AS site_id,
       (SELECT count(*) FROM user_sites us WHERE us.site_id = s.id) AS users,
       (SELECT count(*) FROM documents d
         WHERE d.site_id = s.id AND d.created_at >= date_trunc('month', now())) AS documents_this_month
FROM sites s;
