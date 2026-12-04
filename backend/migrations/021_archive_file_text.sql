-- 021: text extracted from archived files so their content is searchable.
-- NULL means nothing was extracted (unsupported type, or the tool is not installed).
ALTER TABLE archive_files ADD COLUMN IF NOT EXISTS content_text text;
ALTER TABLE archive_files ADD COLUMN IF NOT EXISTS text_source text;
