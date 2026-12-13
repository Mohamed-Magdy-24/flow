-- 056: who opened a paper, and when.
-- One row per person and document: the first time they opened it, the last, and how many times.
-- The GM, the CFO and the finance team each read the other two's receipts, so a paper that sat
-- unopened is visible as such instead of being guessed at.
CREATE TABLE document_opens (
  document_id     uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_opened_at timestamptz NOT NULL DEFAULT now(),
  last_opened_at  timestamptz NOT NULL DEFAULT now(),
  open_count      int NOT NULL DEFAULT 1 CHECK (open_count > 0),
  PRIMARY KEY (document_id, user_id)
);

CREATE INDEX document_opens_recent_idx ON document_opens (document_id, last_opened_at DESC);
