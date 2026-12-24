-- A mapping names its paper type by the type itself, not by a copy of its code.
-- The connection already belongs to a person (migration 084) and, when bound to a
-- factory, to that person alone (099); the rule on it must survive the type being
-- reconfigured, and must never silently attach to a different type that later
-- takes the code. type_code stays as the label the screens show, refreshed from
-- the type it points at; matching reads doc_type_id first and falls back to the
-- code only for rows written before this migration that name no living type.
ALTER TABLE integration_mappings
  ADD COLUMN IF NOT EXISTS doc_type_id uuid REFERENCES document_types(id) ON DELETE SET NULL;

UPDATE integration_mappings m
   SET doc_type_id = t.id
  FROM document_types t
 WHERE m.doc_type_id IS NULL
   AND m.type_code IS NOT NULL
   AND t.code = m.type_code;

CREATE INDEX IF NOT EXISTS integration_mappings_doc_type_idx
  ON integration_mappings (doc_type_id)
  WHERE doc_type_id IS NOT NULL;
