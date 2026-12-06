-- flow:no-transaction
-- Archive search trigram indexes, built without blocking writes (N7 follow-up).
-- Migration 036 creates the same five indexes inside a transaction, which holds a write lock on
-- archive_items and archive_files for the whole build. This file runs outside a transaction so the
-- builds can use CREATE INDEX CONCURRENTLY. The names match 036, so on a database where 036 already
-- ran every statement below is a no-op.
-- The runner executes each statement on its own, because CONCURRENTLY is refused inside a transaction.
-- If a build fails, PostgreSQL leaves an INVALID index with that name, and IF NOT EXISTS will skip it
-- on the next run. Find it with: SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid
-- then drop that index with DROP INDEX CONCURRENTLY IF EXISTS before running the migration again.
-- Manual rollback, only if the indexes must go: DROP INDEX CONCURRENTLY IF EXISTS for each of the five names below.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX CONCURRENTLY IF NOT EXISTS archive_items_title_trgm_idx ON archive_items USING gin (title gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS archive_items_reference_no_trgm_idx ON archive_items USING gin (reference_no gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS archive_items_notes_trgm_idx ON archive_items USING gin (notes gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS archive_files_file_name_trgm_idx ON archive_files USING gin (file_name gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS archive_files_content_text_trgm_idx ON archive_files USING gin (content_text gin_trgm_ops);
