-- 097: HTTP Idempotency-Key support for document creation.
-- One row per (account, key): the claim is inserted in the same transaction
-- that creates the paper, so a double-submit or a retry after a lost
-- response can never create a second draft -- the losing transaction rolls
-- back on this primary key and the stored response is replayed instead.
-- request_hash binds the key to one exact request; reusing the key for a
-- different request is refused rather than replaying the wrong paper.
-- Rows expire after 24 hours and are swept by the retention job, so the
-- stored response (a copy of the created paper) is not kept indefinitely.
CREATE TABLE http_idempotency_keys (
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  idempotency_key text NOT NULL,
  method text NOT NULL,
  path text NOT NULL,
  request_hash text NOT NULL,
  response_status integer,
  response_body jsonb,
  document_id uuid REFERENCES documents (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, idempotency_key),
  CONSTRAINT http_idempotency_keys_key_length CHECK (char_length(idempotency_key) BETWEEN 1 AND 255),
  CONSTRAINT http_idempotency_keys_response_complete CHECK (
    (response_status IS NULL AND response_body IS NULL)
    OR (response_status IS NOT NULL AND response_body IS NOT NULL)
  )
);

-- The retention sweep deletes by expiry; without this it scans the table.
CREATE INDEX http_idempotency_keys_expires_at_idx ON http_idempotency_keys (expires_at);
