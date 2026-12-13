-- 041: the paper original moving between factories, with a receipt at the other end.
-- One open movement per document: a paper cannot be in two places at once.
CREATE TABLE document_movements (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id  uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  from_site_id uuid REFERENCES sites(id),
  to_site_id   uuid NOT NULL REFERENCES sites(id),
  sent_by      uuid NOT NULL REFERENCES users(id),
  sent_at      timestamptz NOT NULL DEFAULT now(),
  received_by  uuid REFERENCES users(id),
  received_at  timestamptz,
  note         text CHECK (note IS NULL OR length(note) <= 500),
  CHECK (from_site_id IS NULL OR from_site_id <> to_site_id),
  CHECK ((received_at IS NULL) = (received_by IS NULL))
);

CREATE INDEX document_movements_doc_idx ON document_movements (document_id, sent_at);
CREATE UNIQUE INDEX document_movements_open_idx ON document_movements (document_id) WHERE received_at IS NULL;
