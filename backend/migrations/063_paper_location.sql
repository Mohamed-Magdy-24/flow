-- 063: where the paper original is now, kept apart from the factory that raised it.
--
-- The factory a paper belongs to (documents.site_id) is the factory that created it and keeps
-- owning it for numbering, visibility and approval. The paper itself travels: a copy raised in
-- BNF and signed for in RNF is in RNF, and the next hand-over leaves from RNF. One column holds
-- that fact, and the movement log (041) writes it, so the two cannot drift apart.
ALTER TABLE documents ADD COLUMN paper_site_id uuid REFERENCES sites(id);

-- A paper starts in the factory that raised it, whichever way the row is written.
CREATE OR REPLACE FUNCTION documents_paper_site_default() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.paper_site_id IS NULL THEN
    NEW.paper_site_id := NEW.site_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER documents_paper_site_default BEFORE INSERT ON documents
FOR EACH ROW EXECUTE FUNCTION documents_paper_site_default();

-- Papers that already moved sit where their last movement put them.
UPDATE documents d
SET paper_site_id = COALESCE(
  (SELECT m.to_site_id FROM document_movements m WHERE m.document_id = d.id ORDER BY m.sent_at DESC, m.id DESC LIMIT 1),
  d.site_id
);

ALTER TABLE documents ALTER COLUMN paper_site_id SET NOT NULL;

CREATE INDEX documents_paper_site_idx ON documents (paper_site_id);
