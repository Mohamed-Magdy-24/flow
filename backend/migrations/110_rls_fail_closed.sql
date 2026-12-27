DO $$ DECLARE t record; BEGIN
 FOR t IN SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables bt ON bt.table_schema=c.table_schema AND bt.table_name=c.table_name AND bt.table_type='BASE TABLE' WHERE c.table_schema='public' AND c.column_name='site_id' LOOP
  EXECUTE format('DROP POLICY IF EXISTS flow_site_scope_restrictive ON %I',t.table_name);
  EXECUTE format($f$CREATE POLICY flow_site_scope_restrictive ON %I AS RESTRICTIVE USING (site_id IS NULL OR coalesce(current_setting('app.site_ids',true),'') = '*' OR 'system'=ANY(string_to_array(coalesce(current_setting('app.roles',true),''),',')) OR site_id::text=ANY(string_to_array(current_setting('app.site_ids',true),','))) WITH CHECK (site_id IS NULL OR coalesce(current_setting('app.site_ids',true),'') = '*' OR 'system'=ANY(string_to_array(coalesce(current_setting('app.roles',true),''),',')) OR site_id::text=ANY(string_to_array(current_setting('app.site_ids',true),',')))$f$,t.table_name);
 END LOOP; END $$;
