import type pg from 'pg';
import { z } from 'zod';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import type { Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { defaultStatuses, statusesForCycle } from '../domain/document-statuses.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DocumentStatusRepository } from '../infrastructure/repositories/document-status-repository.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { stageGrant } from './stage-holders.js';
import { attachmentSlotsSchema } from '../domain/paper-form.js';
import { approvalOrder, branchGraphProblem } from '../domain/canvas-routing.js';
import { subflowTypeCode } from '../domain/subflow.js';
import { checkSubflowTargets } from './subflow-canvas-validation.js';

/** A node on either canvas: a soft card with an icon, a label, a position and an owner. */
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

const nodeInput = z
  .object({
    // A node the client already has sends its id; a new one sends any temporary id so its edges can
    // point at it. The saved canvas comes back with real ids.
    id: z.string().min(1).max(64).optional(),
    kind: z.string().min(2).max(32),
    label: z.string().trim().min(1).max(80),
    icon: z.string().trim().min(1).max(40).default('circle'),
    posX: z.number().min(-100_000).max(100_000),
    posY: z.number().min(-100_000).max(100_000),
    ownerKind: z.enum(['account', 'role', 'none']).default('none'),
    ownerUserId: z.string().uuid().nullable().optional(),
    ownerRole: z.string().trim().max(40).nullable().optional(),
    stepNo: z.number().int().min(0).max(99).nullable().optional(),
    config: z.record(z.string(), z.unknown()).default({}),
    condition: z
      .object({
        field: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/),
        op: z.enum(['gt', 'gte', 'lt', 'lte', 'eq', 'neq', 'contains']),
        value: z.string().trim().min(1).max(200),
      })
      .strict()
      .nullable()
      .optional(),
    // Server-computed and ignored on save: a client that loads a board and sends it back carries it,
    // and the holder is never something the board decides.
    stageGrant: z.unknown().optional(),
    ownerName: z.string().nullable().optional(),
  })
  .strict();

const edgeInput = z
  .object({ from: z.string().min(1).max(64), to: z.string().min(1).max(64), branch: z.enum(['true', 'false']).nullable().optional() })
  .strict();

export const canvasInput = z
  .object({
    nodes: z.array(nodeInput).max(80),
    edges: z.array(edgeInput).max(200),
  })
  .strict();

export type CanvasInput = z.infer<typeof canvasInput>;

/** The papers a node raises, normalised out of the node's config into the column the engine reads. */
function spawnsOf(config: Record<string, unknown>): { typeCode: string; required: boolean }[] {
  const raw = config.spawns;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is { typeCode?: unknown; required?: unknown } => typeof x === 'object' && x !== null)
    .map((x) => ({ typeCode: typeof x.typeCode === 'string' ? x.typeCode : '', required: x.required === true }))
    .filter((x) => x.typeCode.length > 0);
}

const CYCLE_KINDS = ['trigger', 'approval', 'action', 'subflow'];
const TYPE_KINDS = ['field_group', 'attachment', 'cycle_link'];

/**
 * Both canvases. A cycle canvas is the paper's route through people; a document-type canvas is what
 * the paper carries. Saving a canvas writes the nodes and edges and, for a cycle, derives the runtime
 * steps from the approval nodes in the order the edges put them, so the approval engine keeps working
 * from the same source the canvas shows.
 */
export class CanvasService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly statuses: DocumentStatusRepository,
    private readonly audit: AuditRepository,
  ) {}

  private requireManager(p: Principal): void {
    if (!can(p, 'admin.documentTypes')) throw forbidden('Only the CFO, the GM or the Administrator can edit a cycle');
  }

  async listCycles(p: Principal): Promise<Array<Canvas & { code: string; name: string; nameEn: string; nameAr: string; terminalState: string; stepCount: number; docTypeCode: string | null; inUse: boolean }>> {
    this.requireManager(p);
    // The cycle's name comes from the document type it runs, in both languages, so an Arabic board
    // never shows an English cycle name.
    const cycles = await this.pool.query(
      `SELECT w.id, w.code, w.name, w.terminal_state,
              COALESCE(t.code, fallback.code) AS doc_type_code,
              COALESCE(t.name_en, fallback.name_en) AS name_en,
              COALESCE(t.name_ar, fallback.name_ar) AS name_ar
       FROM workflows w
       LEFT JOIN document_types t ON t.workflow_id = w.id
       -- A cycle an earlier version of the type left behind has no type pointing at it, so the name is
       -- resolved from the type whose code the cycle is built on. Without this an Arabic list shows the
       -- English name the cycle was stored with.
       LEFT JOIN LATERAL (
         SELECT dt.code, dt.name_en, dt.name_ar FROM document_types dt
         WHERE dt.code = split_part(w.code, '_', 1) OR w.code LIKE dt.code || '\_%'
         ORDER BY dt.code LIMIT 1
       ) fallback ON true
       ORDER BY w.code`,
    );
    const out = [];
    for (const row of cycles.rows) {
      const canvas = await this.loadCycle(this.pool, row.id as string);
      out.push({
        ...canvas,
        code: row.code as string,
        name: row.name as string,
        nameEn: (row.name_en as string | null) ?? (row.name as string),
        nameAr: (row.name_ar as string | null) ?? (row.name as string),
        docTypeCode: (row.doc_type_code as string | null) ?? null,
        // A cycle no document type points at any more is a previous version kept for the papers
        // that started on it. The list says so instead of showing it as a live, empty board.
        inUse: (row.doc_type_code as string | null) !== null,
        terminalState: row.terminal_state as string,
        stepCount: canvas.nodes.filter((n) => n.kind === 'approval' || n.kind === 'subflow').length,
      });
    }
    return out;
  }

  async saveCycle(p: Principal, workflowId: string, input: CanvasInput): Promise<Canvas> {
    this.requireManager(p);
    this.checkKinds(input, CYCLE_KINDS, 'cycle');
    // A cycle with no stage at all would leave every paper of its type unable to move, so it is
    // refused here rather than discovered at submit. A subflow is a stage: the paper waits there
    // on the linked paper, so a cycle that only invokes another cycle is a route.
    if (input.nodes.filter((n) => n.kind === 'approval' || n.kind === 'subflow').length === 0) {
      throw invalid('A cycle needs at least one approval stage', { nodes: 'no_approval' });
    }
    // A subflow names the paper type it invokes and nobody holds it: a holder on the node would
    // promise a person a stage the engine never gives them.
    for (const node of input.nodes) {
      if (node.kind !== 'subflow') continue;
      if (!subflowTypeCode(node.config)) {
        throw invalid('A subflow stage needs the paper type it invokes', { subflow: 'no_type' });
      }
      if (node.ownerUserId || node.ownerRole) {
        throw invalid('A subflow stage is held by nobody; the linked paper decides it', { subflow: 'has_holder' });
      }
    }
    // Every approval node names its holder: a role, or one employee. A node with
    // neither would derive no stage and the paper would silently skip it.
    for (const node of input.nodes) {
      if (node.kind !== 'approval') continue;
      const role = node.ownerRole ?? (node.config.roleCode as string | undefined);
      if (!role && !node.ownerUserId) throw invalid('An approval node needs a role or a named person', { nodes: 'no_holder' });
    }
    return withTransaction(this.pool, async (tx) => {
      const wf = await tx.query('SELECT id, code, name, terminal_state FROM workflows WHERE id = $1', [workflowId]);
      if (wf.rowCount === 0) throw notFound('Cycle not found');
      await checkSubflowTargets(tx, workflowId, input.nodes.filter((n) => n.kind === 'subflow').map((n) => subflowTypeCode(n.config)!));
      const used = await tx.query('SELECT count(*)::int AS n FROM documents WHERE workflow_id = $1', [workflowId]);
      // With no paper on this route the board can be rewritten in place: there is nobody to disturb.
      if (used.rows[0].n === 0) {
        await this.writeCanvas(tx, 'cycle', workflowId, input);
        await this.deriveSteps(tx, workflowId);
        await this.syncTypeStatuses(tx, workflowId);
        return this.loadCycle(tx, workflowId);
      }
      // Papers have started on this route. Draw the new one on a savepoint first: if the route a paper
      // walks is unchanged, the board is only a picture and can be saved where it is; if it changed, the
      // papers in flight keep the route they started on and the type moves to a new version.
      const before = await this.stepsSignature(tx, workflowId);
      await tx.query('SAVEPOINT canvas_probe');
      await this.writeCanvas(tx, 'cycle', workflowId, input);
      await this.deriveSteps(tx, workflowId);
      const after = await this.stepsSignature(tx, workflowId);
      if (after === before) {
        await tx.query('RELEASE SAVEPOINT canvas_probe');
        await this.syncTypeStatuses(tx, workflowId);
        return this.loadCycle(tx, workflowId);
      }
      await tx.query('ROLLBACK TO SAVEPOINT canvas_probe');
      const versioned = await this.versionWorkflow(tx, p.id, workflowId, wf.rows[0].code as string, wf.rows[0].name as string, wf.rows[0].terminal_state as string);
      await this.writeCanvas(tx, 'cycle', versioned, input);
      await this.deriveSteps(tx, versioned);
      await this.syncTypeStatuses(tx, versioned);
      return this.loadCycle(tx, versioned);
    });
  }

  /** The route a paper walks: the stage order and the routing of each stage. */
  private async stepsSignature(tx: pg.PoolClient, workflowId: string): Promise<string> {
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
  }

  /**
   * A new version of a cycle that papers are already walking: a fresh workflow row with its own steps,
   * and the document types that used the old one point at it. The old workflow and its steps are left
   * exactly as they were, so a paper in flight finishes on the route it started on.
   */
  private async versionWorkflow(tx: pg.PoolClient, actorId: string, workflowId: string, code: string, name: string, terminalState: string): Promise<string> {
    const n = Number((await tx.query('SELECT count(*) AS n FROM workflows WHERE code LIKE $1', [`${code}\_v%`])).rows[0].n);
    const made = await tx.query('INSERT INTO workflows (code, name, terminal_state) VALUES ($1,$2,$3) RETURNING id', [
      `${code}_v${n + 1}`,
      name,
      terminalState,
    ]);
    const newId = made.rows[0].id as string;
    await tx.query('UPDATE document_types SET workflow_id = $2 WHERE workflow_id = $1', [workflowId, newId]);
    // A version nobody can see in the log is the sort of change that gets argued about later.
    await this.audit.append(tx, { actorId, entity: 'workflow', entityId: newId, action: 'version', before: { workflowId }, after: { workflowId: newId } });
    return newId;
  }

  /**
   * Gives a document type its canvas if it has none. Called when a type is created, so a type made
   * after the canvas existed is never a blank board while its editor shows stages.
   */
  async ensureTypeCanvas(docTypeId: string): Promise<void> {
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
  }

  /**
   * Gives a cycle its cards if it has none: a trigger and one approval card per stage, wired in order.
   * A type created after the node model would otherwise have stages in its editor and an empty board.
   */
  async ensureCycleCanvas(workflowId: string): Promise<void> {
    const have = await this.pool.query('SELECT 1 FROM cycle_nodes WHERE workflow_id = $1 LIMIT 1', [workflowId]);
    if ((have.rowCount ?? 0) > 0) return;
    const steps = await this.pool.query('SELECT ws.step_no, ws.role_code, ws.assignee_user_id, u.full_name AS assignee_name FROM workflow_steps ws LEFT JOIN users u ON u.id = ws.assignee_user_id WHERE ws.workflow_id = $1 ORDER BY ws.step_no', [workflowId]);
    if (steps.rowCount === 0) return;
    await withTransaction(this.pool, async (tx) => {
      let previous = (
        await tx.query(
          `INSERT INTO cycle_nodes (workflow_id, kind, label, icon, pos_x, pos_y, owner_kind) VALUES ($1, 'trigger', 'canvas.triggerLabel', 'send', 40, 40, 'none') RETURNING id`,
          [workflowId],
        )
      ).rows[0].id as string;
      for (const [index, step] of steps.rows.entries()) {
        const card = step.assignee_user_id
          ? await tx.query(
              `INSERT INTO cycle_nodes (workflow_id, kind, label, icon, pos_x, pos_y, owner_kind, owner_user_id, step_no)
               VALUES ($1, 'approval', $2, 'user', $3, $4, 'account', $5, $6) RETURNING id`,
              [workflowId, (step.assignee_name as string | null) ?? 'canvas.personLabel', 340 + (index % 3) * 320, 40 + Math.floor(index / 3) * 160, step.assignee_user_id as string, step.step_no as number],
            )
          : await tx.query(
              `INSERT INTO cycle_nodes (workflow_id, kind, label, icon, pos_x, pos_y, owner_kind, owner_role, step_no)
               VALUES ($1, 'approval', $2, 'check', $3, $4, 'role', $2, $5) RETURNING id`,
              [workflowId, step.role_code as string, 340 + (index % 3) * 320, 40 + Math.floor(index / 3) * 160, step.step_no as number],
            );
        await tx.query('INSERT INTO cycle_edges (workflow_id, from_node, to_node) VALUES ($1,$2,$3)', [workflowId, previous, card.rows[0].id]);
        previous = card.rows[0].id as string;
      }
    });
  }

  async getTypeCanvas(p: Principal, docTypeId: string): Promise<Canvas> {
    this.requireManager(p);
    return this.loadType(this.pool, docTypeId);
  }

  async saveTypeCanvas(p: Principal, docTypeId: string, input: CanvasInput): Promise<Canvas> {
    this.requireManager(p);
    this.checkKinds(input, TYPE_KINDS, 'type');
    return withTransaction(this.pool, async (tx) => {
      const t = await tx.query('SELECT id FROM document_types WHERE id = $1', [docTypeId]);
      if (t.rowCount === 0) throw notFound('Document type not found');
      await this.writeCanvas(tx, 'type', docTypeId, input);
      await this.syncTypeFromCanvas(tx, docTypeId);
      // The cycle a type points at can be changed from its own canvas, so the list follows it here too.
      const linked = await tx.query('SELECT workflow_id FROM document_types WHERE id = $1', [docTypeId]);
      if (linked.rows[0]?.workflow_id) await this.syncTypeStatuses(tx, linked.rows[0].workflow_id as string);
      return this.loadType(tx, docTypeId);
    });
  }

  private checkKinds(input: CanvasInput, allowed: string[], which: 'cycle' | 'type'): void {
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
  }

  /** Replaces a canvas in one go: the editor owns the whole picture, so the save is the whole picture. */
  private async writeCanvas(tx: pg.PoolClient, which: 'cycle' | 'type', ownerId: string, input: CanvasInput): Promise<void> {
    const nodeTable = which === 'cycle' ? 'cycle_nodes' : 'type_nodes';
    const edgeTable = which === 'cycle' ? 'cycle_edges' : 'type_edges';
    const ownerColumn = which === 'cycle' ? 'workflow_id' : 'doc_type_id';
    await tx.query(`DELETE FROM ${edgeTable} WHERE ${ownerColumn} = $1`, [ownerId]);
    await tx.query(`DELETE FROM ${nodeTable} WHERE ${ownerColumn} = $1`, [ownerId]);
    // The client may send ids it made up for new nodes; keep a stable index so edges can be rebuilt.
    const idByIndex = new Map<number, string>();
    for (const [index, node] of input.nodes.entries()) {
      if (which === 'cycle') {
        const r = await tx.query(
          `INSERT INTO cycle_nodes (workflow_id, kind, label, icon, pos_x, pos_y, owner_kind, owner_user_id, owner_role, step_no, config, condition, spawns)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
          [
            ownerId, node.kind, node.label, node.icon, node.posX, node.posY,
            // A subflow stage is held by nobody, whatever the client sent as its owner.
            node.kind === 'subflow' ? 'none' : node.ownerKind,
            node.kind === 'subflow' ? null : (node.ownerUserId ?? null),
            node.kind === 'subflow' ? null : (node.ownerRole ?? null),
            node.stepNo ?? null, JSON.stringify(node.config), node.condition ? JSON.stringify(node.condition) : null,
            // The papers a stage raises live in their own column: that is the one the engine reads
            // when the stage is approved, so the panel and the engine share one source of truth.
            JSON.stringify(spawnsOf(node.config)),
          ],
        );
        idByIndex.set(index, r.rows[0].id as string);
      } else {
        const r = await tx.query(
          `INSERT INTO type_nodes (doc_type_id, kind, label, icon, pos_x, pos_y, config) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
          [ownerId, node.kind, node.label, node.icon, node.posX, node.posY, JSON.stringify(node.config)],
        );
        idByIndex.set(index, r.rows[0].id as string);
      }
    }
    const indexOf = (sentId: string): number => {
      const bySent = input.nodes.findIndex((n) => n.id === sentId);
      if (bySent >= 0) return bySent;
      for (const [index, id] of idByIndex) if (id === sentId) return index;
      return -1;
    };

    for (const edge of input.edges) {
      const from = indexOf(edge.from);
      const to = indexOf(edge.to);
      if (from < 0 || to < 0) continue;
      if (which === 'cycle') {
        await tx.query('INSERT INTO cycle_edges (workflow_id, from_node, to_node, branch) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [ownerId, idByIndex.get(from), idByIndex.get(to), edge.branch ?? null]);
      } else {
        await tx.query('INSERT INTO type_edges (doc_type_id, from_node, to_node) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [ownerId, idByIndex.get(from), idByIndex.get(to)]);
      }
    }
  }

  /**
   * The runtime steps follow the canvas: the approval nodes in the order the edges walk them from the
   * trigger, falling back to their position on the canvas when the edges do not form a single line.
   */
  private async deriveSteps(tx: pg.PoolClient, workflowId: string): Promise<void> {
    const nodes = (await tx.query('SELECT id, kind, owner_role, owner_user_id, step_no, config, pos_x, pos_y, condition FROM cycle_nodes WHERE workflow_id = $1', [workflowId])).rows;
    const edges = (await tx.query('SELECT from_node, to_node, branch FROM cycle_edges WHERE workflow_id = $1', [workflowId])).rows;
    // Both sides of a condition are real stages and both are numbered, true side first. The old
    // single-line walk followed whichever edge the database returned last and left the other side
    // as a leftover, so numbering — and the route papers took — depended on row order.
    const byId = new Map(nodes.map((n) => [n.id as string, n]));
    const sorted = [...nodes].sort(
      (a, b) =>
        ((a.step_no as number | null) ?? 999) - ((b.step_no as number | null) ?? 999) ||
        (a.pos_y as number) - (b.pos_y as number) ||
        (a.pos_x as number) - (b.pos_x as number),
    );
    const order = approvalOrder(
      sorted.map((n) => ({ id: n.id as string, kind: n.kind as string, condition: n.condition ?? null })),
      edges.map((e) => ({ from: e.from_node as string, to: e.to_node as string, branch: (e.branch as 'true' | 'false' | null) ?? null })),
    )
      .map((id) => byId.get(id)!)
      .filter(Boolean);
    // A stage keeps the routing it already had: the resolver lives with the runtime step, so a save
    // that only moves cards must never quietly turn a routed stage into a fixed-role one.
    const existing = (await tx.query('SELECT role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature FROM workflow_steps WHERE workflow_id = $1', [workflowId])).rows;
    const routing = new Map(
      existing
        .filter((r) => (r.assignee_user_id as string | null) !== null || (r.role_code as string | null) !== null)
        .map((r) => [(r.assignee_user_id as string | null) ?? (r.role_code as string), r]),
    );
    await tx.query('DELETE FROM workflow_steps WHERE workflow_id = $1', [workflowId]);
    // Stage numbers are unique per cycle, so they are cleared before the new order is written;
    // otherwise renumbering a board collides with the number a stage still holds.
    await tx.query('UPDATE cycle_nodes SET step_no = NULL WHERE workflow_id = $1', [workflowId]);
    for (const [index, node] of order.entries()) {
      const config = (node.config ?? {}) as { resolver?: string; actionKind?: string; returnTo?: string; requiresSignature?: boolean; roleCode?: string };
      if (node.kind === 'subflow') {
        // Held by nobody: the step exists so the paper has somewhere to wait, and its outcome
        // arrives from the linked paper, never from a person deciding this stage.
        await tx.query(
          `INSERT INTO workflow_steps (workflow_id, step_no, role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature)
           VALUES ($1,$2,NULL,NULL,'fixed_role','subflow','creator',false)`,
          [workflowId, index + 1],
        );
        await tx.query('UPDATE cycle_nodes SET step_no = $2, updated_at = now() WHERE id = $1', [node.id, index + 1]);
        continue;
      }
      // A person node derives a stage held by that employee alone; a role node
      // derives the role stage it always did. The node is the cycle, either way.
      const assigneeUserId = (node.owner_user_id as string | null) ?? null;
      const roleCode = assigneeUserId ? null : ((node.owner_role as string | null) ?? config.roleCode ?? null);
      if (!roleCode && !assigneeUserId) continue;
      const kept = routing.get(assigneeUserId ?? roleCode!);
      await tx.query(
        `INSERT INTO workflow_steps (workflow_id, step_no, role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          workflowId, index + 1, roleCode, assigneeUserId,
          assigneeUserId ? 'fixed_role' : (config.resolver ?? (kept?.resolver as string | undefined) ?? 'fixed_role'),
          config.actionKind ?? (kept?.action_kind as string | undefined) ?? 'approve',
          config.returnTo ?? (kept?.return_to as string | undefined) ?? 'creator',
          config.requiresSignature === true || kept?.requires_signature === true,
        ],
      );
      await tx.query('UPDATE cycle_nodes SET step_no = $2, updated_at = now() WHERE id = $1', [node.id, index + 1]);
    }
  }

  /**
   * The status list of every type that runs this cycle, rebuilt from the stages the cycle has now. A
   * paper's chips and its type's statuses are two readings of one list, so the list is derived here on
   * every save instead of being left behind when the cycle grows or shrinks. The names and the order
   * already set stay as they are; only the statuses the cycle gained or lost change.
   */
  private async syncTypeStatuses(tx: pg.PoolClient, workflowId: string): Promise<void> {
    const steps = await tx.query('SELECT step_no FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no', [workflowId]);
    const derived = defaultStatuses(steps.rows.map((row) => ({ stepNo: row.step_no as number })));
    const types = await tx.query('SELECT id FROM document_types WHERE workflow_id = $1', [workflowId]);
    for (const row of types.rows) {
      const id = row.id as string;
      const existing = await this.statuses.forType(tx, id);
      await this.statuses.replace(tx, id, statusesForCycle(existing, derived));
    }
  }

  /** The type's own paper: its field groups become the form schema, its attachment node the policy. */
  private async syncTypeFromCanvas(tx: pg.PoolClient, docTypeId: string): Promise<void> {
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
  }

  private async loadCycle(db: pg.Pool | pg.PoolClient, workflowId: string): Promise<Canvas> {
    const nodes = await db.query('SELECT cn.*, u.full_name AS owner_name FROM cycle_nodes cn LEFT JOIN users u ON u.id = cn.owner_user_id WHERE cn.workflow_id = $1 ORDER BY cn.pos_x, cn.pos_y', [workflowId]);
    const edges = await db.query('SELECT from_node, to_node, branch FROM cycle_edges WHERE workflow_id = $1', [workflowId]);
    const runtimeSteps = await db.query<{ id: string; step_no: number }>('SELECT id, step_no FROM workflow_steps WHERE workflow_id = $1', [workflowId]);
    const stepByNo = new Map(runtimeSteps.rows.map((r) => [r.step_no, r.id]));
    const canvas: Canvas = {
      id: workflowId,
      nodes: nodes.rows.map((n) => ({
        id: n.id as string,
        kind: n.kind as string,
        label: n.label as string,
        icon: n.icon as string,
        posX: Number(n.pos_x),
        posY: Number(n.pos_y),
        ownerKind: n.owner_kind as CanvasNode['ownerKind'],
        ownerUserId: (n.owner_user_id as string | null) ?? null,
        ownerName: (n.owner_name as string | null) ?? null,
        ownerRole: (n.owner_role as string | null) ?? null,
        stepNo: (n.step_no as number | null) ?? null,
        // The papers a stage raises come back from the column the engine reads, so the panel shows
        // exactly what will run.
        config: { ...((n.config ?? {}) as Record<string, unknown>), spawns: (n.spawns ?? []) as unknown[] },
        condition: (n.condition ?? null) as Record<string, unknown> | null,
        stageGrant: null,
      })),
      edges: edges.rows.map((e) => ({ from: e.from_node as string, to: e.to_node as string, branch: (e.branch as 'true' | 'false' | null) ?? null })),
    };
    return this.withStageGrants(db, canvas, stepByNo);
  }

  /** Fills the stage-grant line for the approval nodes that are runtime stages. */
  private async withStageGrants(db: pg.Pool | pg.PoolClient, canvas: Canvas, stepByNo: Map<number, string>): Promise<Canvas> {
    const nodes = [...canvas.nodes];
    for (const [index, node] of nodes.entries()) {
      if (node.kind !== 'approval' || !node.stepNo) continue;
      const stepId = stepByNo.get(node.stepNo);
      if (!stepId) continue;
      const grant = await stageGrant(db, stepId);
      let personNames: string[] = [];
      if (grant.personIds.length > 0) {
        const people = await db.query<{ id: string; full_name: string }>('SELECT id, full_name FROM users WHERE id = ANY($1)', [grant.personIds]);
        personNames = grant.personIds.map((id) => people.rows.find((r) => r.id === id)?.full_name ?? '?');
      }
      nodes[index] = { ...node, stageGrant: { stepId, roleCode: grant.roleCode, personIds: grant.personIds, personNames } };
    }
    return { ...canvas, nodes };
  }

  private async loadType(db: pg.Pool | pg.PoolClient, docTypeId: string): Promise<Canvas> {
    const nodes = await db.query('SELECT * FROM type_nodes WHERE doc_type_id = $1 ORDER BY pos_x, pos_y', [docTypeId]);
    const edges = await db.query('SELECT from_node, to_node, NULL::text AS branch FROM type_edges WHERE doc_type_id = $1', [docTypeId]);
    return {
      id: docTypeId,
      nodes: nodes.rows.map((n) => ({
        id: n.id as string,
        kind: n.kind as string,
        label: n.label as string,
        icon: n.icon as string,
        posX: Number(n.pos_x),
        posY: Number(n.pos_y),
        ownerKind: 'none' as const,
        ownerUserId: null,
        ownerRole: null,
        stepNo: null,
        config: (n.config ?? {}) as Record<string, unknown>,
        condition: null,
        stageGrant: null,
      })),
      edges: edges.rows.map((e) => ({ from: e.from_node as string, to: e.to_node as string, branch: null })),
    };
  }
}
