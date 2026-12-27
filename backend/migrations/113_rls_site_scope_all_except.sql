-- Site scope can now be "every factory except these": a global allow (a
-- CFO/GM/Administrator role, or a global visibility grant) plus a
-- factory-scoped deny. The tenant GUC app.site_ids carries that as
-- '!id,id' (see tenantSiteGuc). Recreate the restrictive site-scope policy
-- (migration 110 shape) on every site-scoped table so it reads the '!' form:
-- a row is in scope when its site is not one of the excluded ids. The plain
-- list form is guarded to non-'!' values, so an excluded id can never match
-- through the list clause, and an empty GUC still matches nothing
-- (fail-closed, as 110 left it).
DO $$ DECLARE t record; BEGIN
 FOR t IN SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables bt ON bt.table_schema=c.table_schema AND bt.table_name=c.table_name AND bt.table_type='BASE TABLE' WHERE c.table_schema='public' AND c.column_name='site_id' LOOP
  EXECUTE format('DROP POLICY IF EXISTS flow_site_scope_restrictive ON %I',t.table_name);
  EXECUTE format($f$CREATE POLICY flow_site_scope_restrictive ON %I AS RESTRICTIVE
    USING (site_id IS NULL
           OR coalesce(current_setting('app.site_ids',true),'') = '*'
           OR 'system'=ANY(string_to_array(coalesce(current_setting('app.roles',true),''),','))
           OR (left(coalesce(current_setting('app.site_ids',true),''),1) = '!'
               AND NOT (site_id::text = ANY(string_to_array(substring(current_setting('app.site_ids',true) from 2),','))))
           OR (left(coalesce(current_setting('app.site_ids',true),''),1) <> '!'
               AND site_id::text = ANY(string_to_array(coalesce(current_setting('app.site_ids',true),''),','))))
    WITH CHECK (site_id IS NULL
           OR coalesce(current_setting('app.site_ids',true),'') = '*'
           OR 'system'=ANY(string_to_array(coalesce(current_setting('app.roles',true),''),','))
           OR (left(coalesce(current_setting('app.site_ids',true),''),1) = '!'
               AND NOT (site_id::text = ANY(string_to_array(substring(current_setting('app.site_ids',true) from 2),','))))
           OR (left(coalesce(current_setting('app.site_ids',true),''),1) <> '!'
               AND site_id::text = ANY(string_to_array(coalesce(current_setting('app.site_ids',true),''),','))))$f$,t.table_name);
 END LOOP; END $$;
