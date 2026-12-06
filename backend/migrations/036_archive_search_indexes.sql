-- Trigram indexes for archive search (ArchiveRepository.search ILIKE '%q%' on title,
-- reference number, notes, file names and extracted text). pg_trgm was first enabled in
-- 012_audit_append_only_and_search.sql; IF NOT EXISTS keeps fresh and migrated databases aligned.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX archive_items_title_trgm_idx ON archive_items USING gin (title gin_trgm_ops);
CREATE INDEX archive_items_reference_no_trgm_idx ON archive_items USING gin (reference_no gin_trgm_ops);
CREATE INDEX archive_items_notes_trgm_idx ON archive_items USING gin (notes gin_trgm_ops);
CREATE INDEX archive_files_file_name_trgm_idx ON archive_files USING gin (file_name gin_trgm_ops);
CREATE INDEX archive_files_content_text_trgm_idx ON archive_files USING gin (content_text gin_trgm_ops);
