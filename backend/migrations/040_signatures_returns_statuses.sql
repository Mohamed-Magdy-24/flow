-- 040: three rules move out of the code and into the cycle the CFO defines:
-- where a return at a stage sends the paper, whether that stage needs a signature,
-- and the status list every account reads for a document type.
ALTER TABLE workflow_steps ADD COLUMN return_to text NOT NULL DEFAULT 'creator'
  CHECK (return_to IN ('creator', 'accounts_admin'));

-- Keep the rule that was hardcoded before this migration: the first three stages went back to the
-- writer, later stages went through the accounts admin. From here on it is per stage and editable.
UPDATE workflow_steps SET return_to = 'accounts_admin' WHERE step_no > 3;

ALTER TABLE workflow_steps ADD COLUMN requires_signature boolean NOT NULL DEFAULT false;
ALTER TABLE document_types ADD COLUMN requires_signature boolean NOT NULL DEFAULT false;

CREATE TABLE document_type_statuses (
  doc_type_id uuid NOT NULL REFERENCES document_types(id) ON DELETE CASCADE,
  code        text NOT NULL CHECK (code ~ '^[A-Z0-9_]{1,24}$'),
  kind        text NOT NULL CHECK (kind IN ('draft', 'stage', 'returned', 'returned_to_admin', 'at_purchasing', 'approved', 'paid', 'cancelled')),
  step_no     int CHECK (step_no IS NULL OR step_no > 0),
  name_en     text CHECK (name_en IS NULL OR length(name_en) BETWEEN 2 AND 80),
  name_ar     text CHECK (name_ar IS NULL OR length(name_ar) BETWEEN 2 AND 80),
  seq         int NOT NULL CHECK (seq > 0),
  PRIMARY KEY (doc_type_id, code),
  UNIQUE (doc_type_id, seq),
  CHECK ((kind = 'stage') = (step_no IS NOT NULL))
);

INSERT INTO document_type_statuses (doc_type_id, code, kind, step_no, seq)
SELECT t.id, 'DRAFT', 'draft', NULL, 1 FROM document_types t;

INSERT INTO document_type_statuses (doc_type_id, code, kind, step_no, seq)
SELECT t.id, 'STAGE_' || ws.step_no, 'stage', ws.step_no, ws.step_no + 1
FROM document_types t JOIN workflow_steps ws ON ws.workflow_id = t.workflow_id;

INSERT INTO document_type_statuses (doc_type_id, code, kind, step_no, seq)
SELECT t.id, s.code, s.kind, NULL, s.seq
FROM document_types t
CROSS JOIN (VALUES ('RETURNED', 'returned', 1000), ('RETURNED_TO_ADMIN', 'returned_to_admin', 1001),
                   ('AT_PURCHASING', 'at_purchasing', 1002), ('APPROVED', 'approved', 1003),
                   ('PAID', 'paid', 1004), ('CANCELLED', 'cancelled', 1005)) AS s(code, kind, seq);

CREATE TABLE document_signatures (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id   uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  step_no       int NOT NULL CHECK (step_no > 0),
  revision      int NOT NULL,
  signer_id     uuid NOT NULL REFERENCES users(id),
  on_behalf_of  uuid REFERENCES users(id),
  mime          text NOT NULL CHECK (mime IN ('image/png', 'image/jpeg')),
  image         bytea NOT NULL,
  signed_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, revision, step_no)
);

CREATE INDEX document_signatures_signer_idx ON document_signatures (signer_id, signed_at DESC);
