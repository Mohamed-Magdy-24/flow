-- Holder-visibility candidate reads (DocumentRepository.holderRows) scan only papers
-- waiting on a stage or a relay: in review, or returned to the accounts office. A partial
-- index keeps that scan off the full documents table as decided papers accumulate.
-- The number on this file is assigned 090 at integration.
-- Plain CREATE INDEX: it blocks writes to documents while it builds, so run it in a quiet window.
CREATE INDEX IF NOT EXISTS documents_pending_site_updated_idx
  ON documents (site_id, updated_at, id)
  WHERE status IN ('IN_REVIEW', 'RETURNED_TO_ADMIN');
