import type pg from 'pg';
import { invalid } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';

import { attachmentSlotsSchema } from '../../domain/paper-form.js';
import { branchGraphProblem } from '../../domain/canvas-routing.js';
import { CanvasService } from './part_0.js';
import type { CanvasInput } from './part_4.js';

const __proto_CanvasService_ensureTypeCanvas: CanvasService['ensureTypeCanvas'] = async function(this: CanvasService, docTypeId: string) {
    const have = await this.pool.query('SELECT 1 FROM type_nodes WHERE doc_type_id = $1 LIMIT 1', [docTypeId]);
    if ((have.rowCount ?? 0) > 0) return;
    const t = await this.pool.query('SELECT form_schema, min_attachments, attachment_slots, workflow_id FROM document_types WHERE id = $1', [docTypeId]);
    const row = t.rows[0];
    if (!row) return;
    await withTransaction(this.pool, async (tx) => {
      const group = await tx.query(
        `INSERT INTO type_nodes (doc_type_id, kind, label, icon, pos_x, pos_y, config) VALUES ($1, 'field_group', 'canvas.fieldsLabel', 'list', 60, 140, $2) RETURNING id`,
        [docTypeId, JSON.stringify({ formSchema: row.form_schema })],
      );
      const attach = await tx.query(
        `INSERT INTO type_nodes (doc_type_id, kind, label, icon, pos_x, pos_y, config) VALUES ($1, 'attachment', 'canvas.attachmentsLabel', 'paperclip', 380, 140, $2) RETURNING id`,
        [docTypeId, JSON.stringify({ minAttachments: row.min_attachments })],
      );
      const link = await tx.query(
        `INSERT INTO type_nodes (doc_type_id, kind, label, icon, pos_x, pos_y, config) VALUES ($1, 'cycle_link', 'canvas.cycleLabel', 'git-branch', 700, 140, $2) RETURNING id`,
        [docTypeId, JSON.stringify({ workflowId: row.workflow_id })],
      );
      await tx.query('INSERT INTO type_edges (doc_type_id, from_node, to_node) VALUES ($1,$2,$3), ($1,$4,$5) ON CONFLICT DO NOTHING', [
        docTypeId,
        group.rows[0].id,
        attach.rows[0].id,
        attach.rows[0].id,
        link.rows[0].id,
      ]);
    });
  };
try { CanvasService.prototype.ensureTypeCanvas = __proto_CanvasService_ensureTypeCanvas; } catch { queueMicrotask(() => { CanvasService.prototype.ensureTypeCanvas = __proto_CanvasService_ensureTypeCanvas; }); }

const __proto_CanvasService_checkKinds: CanvasService['checkKinds'] = function(this: CanvasService, input: CanvasInput, allowed: string[], which: 'cycle' | 'type') {
    for (const node of input.nodes) {
      if (!allowed.includes(node.kind)) throw invalid('Unknown node kind', { kind: node.kind });
      if (!node.id) throw invalid('Every card on the canvas needs an id so its connections can point at it', { nodes: 'no_id' });
    }
    if (new Set(input.nodes.map((n) => n.id)).size !== input.nodes.length) {
      throw invalid('Two cards on the canvas carry the same id', { nodes: 'duplicate_id' });
    }
    if (which === 'type') {
      // Conditions and true/false connections are cycle routing; a type canvas says what a paper
      // carries, so carrying them there would save a route nothing ever reads.
      if (input.nodes.some((n) => n.condition) || input.edges.some((e) => e.branch)) {
        throw invalid('A condition belongs on a cycle stage, not on a document type', { condition: 'wrong_canvas' });
      }
      const ids = new Set(input.nodes.map((n) => n.id as string));
      for (const edge of input.edges) {
        if (!ids.has(edge.from) || !ids.has(edge.to)) throw invalid('An edge points at a node that is not on the canvas', { edge: 'dangling' });
        if (edge.from === edge.to) throw invalid('A node cannot point at itself', { edge: 'self' });
      }
      return;
    }
    const problem = branchGraphProblem(
      input.nodes.map((n) => ({ id: n.id as string, kind: n.kind, condition: n.condition ?? null })),
      input.edges.map((e) => ({ from: e.from, to: e.to, branch: e.branch ?? null })),
    );
    if (problem) throw invalid(problem, { branch: 'invalid_route' });
  };
try { CanvasService.prototype.checkKinds = __proto_CanvasService_checkKinds; } catch { queueMicrotask(() => { CanvasService.prototype.checkKinds = __proto_CanvasService_checkKinds; }); }

const __proto_CanvasService_syncTypeFromCanvas: CanvasService['syncTypeFromCanvas'] = async function(this: CanvasService, tx: pg.PoolClient, docTypeId: string) {
    const nodes = (await tx.query('SELECT kind, config FROM type_nodes WHERE doc_type_id = $1', [docTypeId])).rows;
    const fields: unknown[] = [];
    let amountRequired = false;
    let minAttachments: number | null = null;
    let attachmentSlots: unknown = null;
    let workflowId: string | null = null;
    for (const node of nodes) {
      const config = (node.config ?? {}) as { fields?: unknown[]; amountRequired?: boolean; minAttachments?: number; attachmentSlots?: unknown; workflowId?: string };
      if (node.kind === 'field_group') {
        if (Array.isArray(config.fields)) fields.push(...config.fields);
        if (config.amountRequired === true) amountRequired = true;
      }
      if (node.kind === 'attachment' && typeof config.minAttachments === 'number') minAttachments = config.minAttachments;
      if (node.kind === 'attachment' && config.attachmentSlots !== undefined) {
        const parsed = attachmentSlotsSchema.safeParse(config.attachmentSlots);
        if (!parsed.success) throw invalid('Attachment slots are not valid', { attachmentSlots: 'invalid' });
        attachmentSlots = parsed.data;
      }
      if (node.kind === 'cycle_link' && typeof config.workflowId === 'string') workflowId = config.workflowId;
    }
    await tx.query(
      `UPDATE document_types SET form_schema = $2, min_attachments = COALESCE($3, min_attachments), workflow_id = COALESCE($4, workflow_id),
              attachment_slots = COALESCE($5::jsonb, attachment_slots) WHERE id = $1`,
      [docTypeId, JSON.stringify({ amountRequired, fields }), minAttachments, workflowId, attachmentSlots === null ? null : JSON.stringify(attachmentSlots)],
    );
  };
try { CanvasService.prototype.syncTypeFromCanvas = __proto_CanvasService_syncTypeFromCanvas; } catch { queueMicrotask(() => { CanvasService.prototype.syncTypeFromCanvas = __proto_CanvasService_syncTypeFromCanvas; }); }

const __proto_CanvasService_stepsSignature: CanvasService['stepsSignature'] = async function(this: CanvasService, tx: pg.PoolClient, workflowId: string) {
    const r = await tx.query(
      'SELECT step_no, role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no',
      [workflowId],
    );
    const steps = r.rows.map((x) => [x.step_no, x.role_code, x.assignee_user_id, x.resolver, x.action_kind, x.return_to, x.requires_signature].join(':')).join('|');
    // The route is the edges and the conditions too: rewiring a true side to another stage, or
    // changing the value a condition reads, changes where papers in flight go even when the stage
    // list itself is identical, so it versions the cycle like any other route change.
    const route = await tx.query(
      `SELECT n.step_no, n.kind, n.config->>'subflowTypeCode' AS subflow_type, n.condition, e.branch, t.step_no AS to_step
         FROM cycle_nodes n
         LEFT JOIN cycle_edges e ON e.from_node = n.id
         LEFT JOIN cycle_nodes t ON t.id = e.to_node
        WHERE n.workflow_id = $1
        ORDER BY n.step_no NULLS LAST, e.branch NULLS LAST, t.step_no NULLS LAST`,
      [workflowId],
    );
    const edges = route.rows
      .map((x) => [x.step_no, x.kind, x.subflow_type, JSON.stringify(x.condition ?? null), x.branch, x.to_step].join(':'))
      .join('|');
    return `${steps}#${edges}`;
  };
try { CanvasService.prototype.stepsSignature = __proto_CanvasService_stepsSignature; } catch { queueMicrotask(() => { CanvasService.prototype.stepsSignature = __proto_CanvasService_stepsSignature; }); }

export interface CanvasNode {
  id: string;
  kind: string;
  label: string;
  icon: string;
  posX: number;
  posY: number;
  ownerKind: 'account' | 'role' | 'none';
  ownerUserId: string | null;
  /** The named employee's name, when the node is a person node, so the board can label it. */
  ownerName?: string | null;
  ownerRole: string | null;
  stepNo: number | null;
  config: Record<string, unknown>;
  /** A true/false condition on the node, evaluated on the paper. */
  condition: Record<string, unknown> | null;
  /**
   * For an approval node: who the rules say can hold this stage. The board used to show the role and
   * nothing else, so a stage granted to one person by name looked like a stage with no holder, and
   * the only way to find the rule was to search the Rules screen. This is the same resolution the
   * submit check and the paper's own panel use, read-only: the board points at the rule, it does not
   * grant anything.
   */
  stageGrant: { stepId: string; roleCode: string | null; personIds: string[]; personNames: string[] } | null;
}

export interface CanvasEdge {
  from: string;
  to: string;
  /** Which side of a true/false node this edge carries. */
  branch: 'true' | 'false' | null;
}

export interface Canvas {
  id: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}
