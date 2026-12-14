-- 089: which of a type's fields are what the paper is approved on.
--
-- An automation may set an ordinary field of a paper at any open state, because that is what a
-- workflow on paper_submitted exists for. It may not change what an approver is about to sign: those
-- fields are writable by a workflow only while the paper is a draft. Which fields those are is the
-- document type's business, not the code's - this column is the declaration, and every existing type
-- starts with the three the product has always treated that way, so nothing changes on the day this
-- lands. A type that adds a payee, a supplier or a total to its approval content declares it here.
ALTER TABLE document_types
  ADD COLUMN IF NOT EXISTS approval_fields text[] NOT NULL DEFAULT '{amount,currency,summary}';

COMMENT ON COLUMN document_types.approval_fields IS
  'Field keys an approver reads and signs. An automation may set these only while the paper is a draft.';

-- Keep the declaration a paper was created with, just as it keeps its original cycle.
-- Existing papers had the same three protected fields on every type. A constant default
-- adds the snapshot without updating existing paper rows or firing their update triggers.
ALTER TABLE documents ADD COLUMN approval_fields text[] NOT NULL DEFAULT '{amount,currency,summary}';
ALTER TABLE documents ALTER COLUMN approval_fields DROP DEFAULT;

CREATE FUNCTION documents_capture_approval_fields() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  SELECT approval_fields INTO NEW.approval_fields FROM document_types WHERE id = NEW.doc_type_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER documents_capture_approval_fields
  BEFORE INSERT ON documents FOR EACH ROW EXECUTE FUNCTION documents_capture_approval_fields();
