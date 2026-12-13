-- One node model for both canvases.
--
-- A cycle is what a paper walks through: its nodes are the trigger, the approvals in order, and the
-- actions. A document type is what the paper itself carries: its field groups, its attachment policy
-- and a link into one cycle. Both canvases are the same idea - soft cards joined by edges - so both
-- get a node table and an edge table of the same shape, and every kind of node comes from data.
CREATE TABLE cycle_nodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('trigger', 'approval', 'action')),
  label text NOT NULL,
  icon text NOT NULL DEFAULT 'circle',
  pos_x numeric(9, 2) NOT NULL DEFAULT 0,
  pos_y numeric(9, 2) NOT NULL DEFAULT 0,
  owner_kind text NOT NULL DEFAULT 'none' CHECK (owner_kind IN ('account', 'role', 'none')),
  owner_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  owner_role text,
  -- The runtime step this approval node drives. Trigger and action nodes leave it null.
  step_no int,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cycle_nodes_workflow_idx ON cycle_nodes (workflow_id, pos_x, pos_y);
CREATE UNIQUE INDEX cycle_nodes_step_idx ON cycle_nodes (workflow_id, step_no) WHERE step_no IS NOT NULL;

CREATE TABLE cycle_edges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  from_node uuid NOT NULL REFERENCES cycle_nodes(id) ON DELETE CASCADE,
  to_node uuid NOT NULL REFERENCES cycle_nodes(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (from_node, to_node),
  CHECK (from_node <> to_node)
);

CREATE TABLE type_nodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_type_id uuid NOT NULL REFERENCES document_types(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('field_group', 'attachment', 'cycle_link')),
  label text NOT NULL,
  icon text NOT NULL DEFAULT 'circle',
  pos_x numeric(9, 2) NOT NULL DEFAULT 0,
  pos_y numeric(9, 2) NOT NULL DEFAULT 0,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX type_nodes_type_idx ON type_nodes (doc_type_id, pos_x, pos_y);

CREATE TABLE type_edges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_type_id uuid NOT NULL REFERENCES document_types(id) ON DELETE CASCADE,
  from_node uuid NOT NULL REFERENCES type_nodes(id) ON DELETE CASCADE,
  to_node uuid NOT NULL REFERENCES type_nodes(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (from_node, to_node),
  CHECK (from_node <> to_node)
);

-- Backfill: every cycle that already exists becomes a canvas. The trigger node opens it, each step
-- becomes an approval node in the order it runs, and the steps are chained the way the runtime walks
-- them, so nothing that works today changes behaviour.
INSERT INTO cycle_nodes (workflow_id, kind, label, icon, pos_x, pos_y, owner_kind, owner_role, step_no)
SELECT w.id, 'trigger', 'canvas.triggerLabel', 'send', 40, 40, 'none', NULL, NULL FROM workflows w;

INSERT INTO cycle_nodes (workflow_id, kind, label, icon, pos_x, pos_y, owner_kind, owner_role, step_no)
-- The path is laid out in rows that alternate direction, so a nine-stage cycle stays readable
-- instead of running off the canvas: three cards per row, the trigger counting as the first.
SELECT ws.workflow_id, 'approval', ws.role_code, 'check',
       40 + (CASE WHEN (ws.step_no / 3) % 2 = 0 THEN ws.step_no % 3 ELSE 2 - ws.step_no % 3 END) * 340,
       40 + (ws.step_no / 3) * 200,
       'role', ws.role_code, ws.step_no
FROM workflow_steps ws
ORDER BY ws.workflow_id, ws.step_no;

INSERT INTO cycle_edges (workflow_id, from_node, to_node)
SELECT a.workflow_id, a.id, b.id
FROM cycle_nodes a
JOIN cycle_nodes b
  ON b.workflow_id = a.workflow_id
 AND (
   (a.kind = 'trigger' AND b.step_no = 1)
   OR (a.step_no IS NOT NULL AND b.step_no = a.step_no + 1)
 );

-- Backfill the document-type canvas: one field group per type, an attachment node, and the link into
-- the cycle the type already points at.
INSERT INTO type_nodes (doc_type_id, kind, label, icon, pos_x, pos_y, config)
SELECT t.id, 'field_group', 'canvas.fieldsLabel', 'list', 60, 140, jsonb_build_object('formSchema', t.form_schema)
FROM document_types t;

INSERT INTO type_nodes (doc_type_id, kind, label, icon, pos_x, pos_y, config)
SELECT t.id, 'attachment', 'canvas.attachmentsLabel', 'paperclip', 380, 140, jsonb_build_object('minAttachments', t.min_attachments)
FROM document_types t;

INSERT INTO type_nodes (doc_type_id, kind, label, icon, pos_x, pos_y, config)
SELECT t.id, 'cycle_link', 'canvas.cycleLabel', 'git-branch', 700, 140, jsonb_build_object('workflowId', t.workflow_id)
FROM document_types t;

INSERT INTO type_edges (doc_type_id, from_node, to_node)
SELECT a.doc_type_id, a.id, b.id
FROM type_nodes a
JOIN type_nodes b ON b.doc_type_id = a.doc_type_id
WHERE (a.kind = 'field_group' AND b.kind = 'attachment')
   OR (a.kind = 'attachment' AND b.kind = 'cycle_link');
