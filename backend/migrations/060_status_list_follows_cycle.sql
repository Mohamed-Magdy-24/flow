-- A document type's status list is derived from its cycle: the draft, one status per stage, then the
-- states a paper can end in. Editing a cycle on the canvas rebuilt the runtime steps and left the list
-- behind, so a type could list STAGE_1 alone while its papers reached stage 3: the paper showed no chip
-- for the stages it had passed, and exporting that configuration wrote a file the app's own importer
-- refused. The list is derived on every cycle save from here on; this repairs the installations that
-- already carry a list out of step with the cycle. A list that already matches its cycle is left exactly
-- as it is, names and order included.

CREATE TEMP TABLE statuses_out_of_step ON COMMIT DROP AS
SELECT t.id AS doc_type_id, t.workflow_id
FROM document_types t
WHERE EXISTS (
        SELECT 1 FROM document_type_statuses s
        WHERE s.doc_type_id = t.id
          AND (
            (s.kind = 'stage' AND NOT EXISTS (
               SELECT 1 FROM workflow_steps ws
               WHERE ws.workflow_id = t.workflow_id AND s.code = 'STAGE_' || ws.step_no))
            OR (s.kind <> 'stage' AND s.code NOT IN ('DRAFT', 'RETURNED', 'RETURNED_TO_ADMIN', 'AT_PURCHASING', 'APPROVED', 'PAID', 'CANCELLED'))
          )
      )
   OR EXISTS (
        SELECT 1 FROM workflow_steps ws
        WHERE ws.workflow_id = t.workflow_id
          AND NOT EXISTS (
            SELECT 1 FROM document_type_statuses s WHERE s.doc_type_id = t.id AND s.code = 'STAGE_' || ws.step_no)
      )
   OR NOT EXISTS (SELECT 1 FROM document_type_statuses s WHERE s.doc_type_id = t.id);

-- The names the CFO or GM gave the statuses that survive the rebuild travel with them.
CREATE TEMP TABLE status_names_kept ON COMMIT DROP AS
SELECT s.doc_type_id, s.code, s.name_en, s.name_ar
FROM document_type_statuses s
JOIN statuses_out_of_step b ON b.doc_type_id = s.doc_type_id;

DELETE FROM document_type_statuses s
USING statuses_out_of_step b
WHERE s.doc_type_id = b.doc_type_id;

INSERT INTO document_type_statuses (doc_type_id, code, kind, step_no, name_en, name_ar, seq)
SELECT d.doc_type_id, d.code, d.kind, d.step_no, k.name_en, k.name_ar, d.seq
FROM (
  SELECT b.doc_type_id, x.code, x.kind, x.step_no,
         row_number() OVER (PARTITION BY b.doc_type_id ORDER BY x.ord) AS seq
  FROM statuses_out_of_step b
  CROSS JOIN LATERAL (
    SELECT 'DRAFT'::text AS code, 'draft'::text AS kind, NULL::int AS step_no, 0 AS ord
    UNION ALL
    SELECT 'STAGE_' || ws.step_no, 'stage', ws.step_no, ws.step_no
    FROM workflow_steps ws WHERE ws.workflow_id = b.workflow_id
    UNION ALL
    SELECT v.code, v.kind, NULL::int, 1000 + v.ord
    FROM (VALUES ('RETURNED', 'returned', 0), ('RETURNED_TO_ADMIN', 'returned_to_admin', 1), ('AT_PURCHASING', 'at_purchasing', 2),
                 ('APPROVED', 'approved', 3), ('PAID', 'paid', 4), ('CANCELLED', 'cancelled', 5)) AS v(code, kind, ord)
  ) x
) d
LEFT JOIN status_names_kept k ON k.doc_type_id = d.doc_type_id AND k.code = d.code
ORDER BY d.doc_type_id, d.seq;
