DO $$ DECLARE t record; BEGIN
 FOR t IN SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND column_name='site_id' LOOP
  EXECUTE format('DROP POLICY IF EXISTS flow_site_scope_restrictive ON %I',t.table_name);
  EXECUTE format($f$CREATE POLICY flow_site_scope_restrictive ON %I AS RESTRICTIVE USING (site_id IS NULL OR coalesce(current_setting('app.site_ids',true),'') IN ('','*') OR 'system'=ANY(string_to_array(coalesce(current_setting('app.roles',true),''),',')) OR site_id::text=ANY(string_to_array(current_setting('app.site_ids',true),','))) WITH CHECK (site_id IS NULL OR coalesce(current_setting('app.site_ids',true),'') IN ('','*') OR 'system'=ANY(string_to_array(coalesce(current_setting('app.roles',true),''),',')) OR site_id::text=ANY(string_to_array(current_setting('app.site_ids',true),',')))$f$,t.table_name);
 END LOOP; END $$;
