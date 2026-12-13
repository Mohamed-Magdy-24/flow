-- Papers depend on other papers. A link is data, not text in a field: it names the parent, the child,
-- the node that produced the child and which branch of that node was taken, and whether the parent
-- must be approved before the child can be submitted.
CREATE TABLE document_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  child_document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  node_id uuid REFERENCES cycle_nodes(id) ON DELETE SET NULL,
  branch text CHECK (branch IN ('true', 'false')),
  required boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parent_document_id, child_document_id)
);

CREATE INDEX document_links_parent_idx ON document_links (parent_document_id);
CREATE INDEX document_links_child_idx ON document_links (child_document_id);

-- A node can produce more than one paper: [{ "typeCode": "CI", "required": true }].
ALTER TABLE cycle_nodes ADD COLUMN spawns jsonb NOT NULL DEFAULT '[]'::jsonb;
-- A true/false condition on a node, evaluated on the paper: { "field": "amount", "op": "gt", "value": "5000" }.
ALTER TABLE cycle_nodes ADD COLUMN condition jsonb;
-- Which branch an edge carries, so the engine walks the side the paper satisfies.
ALTER TABLE cycle_edges ADD COLUMN branch text CHECK (branch IN ('true', 'false'));
