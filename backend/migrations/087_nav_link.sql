-- 087: the link between a paper and the system of record that gives it a code.
--
-- A reference field is a field on a document type that an external system writes, not an approver. Its
-- value lives beside the paper in its own table, never inside the payload an approver decided on, so a
-- write from outside can never change what somebody saw when they approved. Every write is a row, and a
-- row on the paper's timeline marked as the machine's own act rather than a decision.
--
-- A push rule is a mapping row of kind 'push_document': the status the person chose that sends the paper,
-- the field map, the record set it is written to, where the answer's code is read from and how the record
-- is updated once it has a code. Everything a system of record decides for itself is a column here, never
-- a constant in the code. The code coming back the other way needs no new kind: the existing update_fields
-- mapping already names the fields an inbound call may write, and a reference field among them lands in
-- document_reference_values instead of the payload.
--
-- The connection itself, and who it belongs to, is 084's business: this file adds nothing to it.

ALTER TABLE integration_mappings DROP CONSTRAINT IF EXISTS integration_mappings_target_kind_check;
ALTER TABLE integration_mappings ADD CONSTRAINT integration_mappings_target_kind_check
  CHECK (target_kind IN ('create_document', 'update_fields', 'change_status', 'push_document'));

ALTER TABLE integration_mappings ADD COLUMN IF NOT EXISTS source_id uuid REFERENCES integration_sources(id) ON DELETE SET NULL;
-- The status the person chose. Never a status the code names itself.
ALTER TABLE integration_mappings ADD COLUMN IF NOT EXISTS trigger_status_code text;
-- The reference field the answer's code is written to.
ALTER TABLE integration_mappings ADD COLUMN IF NOT EXISTS reference_field text;
-- The record set a paper is written to, which is not always the one Flow reads.
ALTER TABLE integration_mappings ADD COLUMN IF NOT EXISTS target_entity_set text;
-- Where the code sits in the answer, as a dotted path. Empty means the system does not answer with one.
ALTER TABLE integration_mappings ADD COLUMN IF NOT EXISTS code_response_field text;
-- How an existing record is updated once the paper carries a code. OData v3 (NAV 2015) wants MERGE.
ALTER TABLE integration_mappings ADD COLUMN IF NOT EXISTS update_method text NOT NULL DEFAULT 'PATCH'
  CHECK (update_method IN ('PATCH', 'MERGE', 'PUT'));

CREATE TABLE IF NOT EXISTS document_reference_values (
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  field_key text NOT NULL CHECK (length(field_key) BETWEEN 1 AND 40),
  value text NOT NULL CHECK (length(value) BETWEEN 1 AND 200),
  integration_id uuid REFERENCES integrations(id) ON DELETE SET NULL,
  call_id uuid REFERENCES integration_calls(id) ON DELETE SET NULL,
  written_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (document_id, field_key)
);
COMMENT ON TABLE document_reference_values IS 'A value an external system wrote onto a paper. One per field: a code written twice is written once.';

CREATE TABLE IF NOT EXISTS document_system_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('reference_written')),
  field_key text,
  value text,
  integration_id uuid REFERENCES integrations(id) ON DELETE SET NULL,
  call_id uuid REFERENCES integration_calls(id) ON DELETE SET NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS document_system_events_doc_idx ON document_system_events (document_id, at);
COMMENT ON TABLE document_system_events IS 'What a system did to a paper, kept apart from the step instances and the handover log that record what people did.';

-- Every status a paper reaches, written by the paper itself, so a push can be queued for the moment a
-- status is reached rather than for every paper that happens to be sitting in it. A rule only sends
-- papers that reached its status after the rule was written, so switching a rule on never floods a system
-- of record with history.
CREATE TABLE IF NOT EXISTS document_status_events (
  id bigserial PRIMARY KEY,
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  revision integer NOT NULL,
  code text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS document_status_events_doc_idx ON document_status_events (document_id, at);

CREATE OR REPLACE FUNCTION documents_log_status() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT'
     OR NEW.status IS DISTINCT FROM OLD.status
     OR NEW.current_step IS DISTINCT FROM OLD.current_step
     OR NEW.revision IS DISTINCT FROM OLD.revision THEN
    INSERT INTO document_status_events (document_id, revision, code)
    VALUES (
      NEW.id,
      NEW.revision,
      CASE WHEN NEW.status = 'IN_REVIEW' AND NEW.current_step IS NOT NULL THEN 'STAGE_' || NEW.current_step ELSE NEW.status END
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS documents_status_events ON documents;
CREATE TRIGGER documents_status_events AFTER INSERT OR UPDATE ON documents
  FOR EACH ROW EXECUTE FUNCTION documents_log_status();

-- Papers that already exist start from where they are now; nothing before this point is a status they reached
-- under a rule.
INSERT INTO document_status_events (document_id, revision, code)
SELECT d.id, d.revision,
       CASE WHEN d.status = 'IN_REVIEW' AND d.current_step IS NOT NULL THEN 'STAGE_' || d.current_step ELSE d.status END
FROM documents d
WHERE NOT EXISTS (SELECT 1 FROM document_status_events e WHERE e.document_id = d.id);
