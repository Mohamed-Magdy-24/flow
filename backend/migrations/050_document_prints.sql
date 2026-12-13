-- 050: every paper taken out of the system, as a clean soft copy on screen or a hard copy
-- through the browser's print dialog. The permission that allows it is a paper permission
-- (papers.print, migration 049); this table is the record of who used it, on what, and where.
CREATE TABLE document_prints (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- The factory the paper belongs to, so the record survives the person moving factory.
  site_id     uuid NOT NULL REFERENCES sites(id),
  copy        text NOT NULL CHECK (copy IN ('soft', 'hard')),
  printed_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX document_prints_document_idx ON document_prints (document_id, printed_at DESC);
CREATE INDEX document_prints_user_idx ON document_prints (user_id, printed_at DESC);
