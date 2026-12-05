-- Audit entries carry the factory they belong to, so the audit screen can show each reader only the factories they may see.
-- NULL means the entry has no factory (sessions, saved filters, document types, archive policy): only readers who see every factory get it.
-- site_id is not part of the hash chain, so the chain stays valid.
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS site_id uuid REFERENCES sites(id);
CREATE INDEX IF NOT EXISTS audit_log_site_idx ON audit_log (site_id, seq DESC);

-- The table is append-only by trigger. The one-time backfill lifts the trigger inside this migration's transaction and puts it back.
ALTER TABLE audit_log DISABLE TRIGGER audit_log_no_update_delete;
UPDATE audit_log a SET site_id = d.site_id FROM documents d WHERE a.site_id IS NULL AND a.entity = 'document' AND d.id = a.entity_id;
UPDATE audit_log a SET site_id = d.site_id FROM chat_messages m JOIN documents d ON d.id = m.document_id WHERE a.site_id IS NULL AND a.entity = 'chat_message' AND m.id = a.entity_id;
UPDATE audit_log a SET site_id = d.site_id FROM attachments t JOIN documents d ON d.id = t.document_id WHERE a.site_id IS NULL AND a.entity = 'attachment' AND t.id = a.entity_id;
UPDATE audit_log a SET site_id = i.site_id FROM archive_items i WHERE a.site_id IS NULL AND a.entity = 'archive_item' AND i.id = a.entity_id;
UPDATE audit_log a SET site_id = s.id FROM sites s WHERE a.site_id IS NULL AND a.entity = 'site' AND s.id = a.entity_id;
UPDATE audit_log a SET site_id = dp.site_id FROM users u JOIN departments dp ON dp.id = u.department_id
  WHERE a.site_id IS NULL AND a.entity IN ('user', 'user_access', 'user_roles', 'user_sites', 'user_capabilities') AND u.id = a.entity_id;
UPDATE audit_log a SET site_id = dp.site_id FROM delegations g JOIN users u ON u.id = g.delegator_id JOIN departments dp ON dp.id = u.department_id
  WHERE a.site_id IS NULL AND a.entity = 'delegation' AND g.id = a.entity_id;
ALTER TABLE audit_log ENABLE TRIGGER audit_log_no_update_delete;
