import type pg from 'pg';
import { z } from 'zod';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import type { Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { withTransaction } from '../infrastructure/db/pool.js';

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
  ownerRole: string | null;
  stepNo: number | null;
  config: Record<string, unknown>;
}

export interface CanvasEdge {
  from: string;
  to: string;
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
  })
  .strict();

const edgeInput = z.object({ from: z.string().min(1).max(64), to: z.string().min(1).max(64) }).strict();

export const canvasInput = z
  .object({
    nodes: z.array(nodeInput).max(80),
    edges: z.array(edgeInput).max(200),
  })
  .strict();

export type CanvasInput = z.infer<typeof canvasInput>;

const CYCLE_KINDS = ['trigger', 'approval', 'action'];
const TYPE_KINDS = ['field_group', 'attachment', 'cycle_link'];

/**
 * Both canvases. A cycle canvas is the paper's route through people; a document-type canvas is what
 * the paper carries. Saving a canvas writes the nodes and edges and, for a cycle, derives the runtime
 * steps from the approval nodes in the order the edges put them, so the approval engine keeps working
 * from the same source the canvas shows.
 */
export class CanvasService {
  constructor(private readonly pool: pg.Pool) {}

  private requireManager(p: Principal): void {
    if (!can(p, 'admin.documentTypes')) throw forbidden('Only the CFO or GM can edit a cycle');
  }

  async listCycles(p: Principal): Promise<Array<Canvas & { code: string; name: string; terminalState: string; stepCount: number }>> {
    this.requireManager(p);
    const cycles = await this.pool.query('SELECT id, code, name, terminal_state FROM workflows ORDER BY code');
    const out = [];
    for (const row of cycles.rows) {
      const canvas = await this.loadCycle(this.pool, row.id as string);
      out.push({
        ...canvas,
        code: row.code as string,
        name: row.name as string,
        terminalState: row.terminal_state as string,
        stepCount: canvas.nodes.filter((n) => n.kind === 'approval').length,
      });
    }
    return out;
  }

  async saveCycle(p: Principal, workflowId: string, input: CanvasInput): Promise<Canvas> {
    this.requireManager(p);
    this.checkKinds(input, CYCLE_KINDS);
    return withTransaction(this.pool, async (tx) => {
      const wf = await tx.query('SELECT id FROM workflows WHERE id = $1', [workflowId]);
      if (wf.rowCount === 0) throw notFound('Cycle not found');
      await this.writeCanvas(tx, 'cycle', workflowId, input);
      await this.deriveSteps(tx, workflowId);
      return this.loadCycle(tx, workflowId);
    });
  }

  async getTypeCanvas(p: Principal, docTypeId: string): Promise<Canvas> {
    this.requireManager(p);
    return this.loadType(this.pool, docTypeId);
  }

  async saveTypeCanvas(p: Principal, docTypeId: string, input: CanvasInput): Promise<Canvas> {
    this.requireManager(p);
    this.checkKinds(input, TYPE_KINDS);
    return withTransaction(this.pool, async (tx) => {
      const t = await tx.query('SELECT id FROM document_types WHERE id = $1', [docTypeId]);
      if (t.rowCount === 0) throw notFound('Document type not found');
      await this.writeCanvas(tx, 'type', docTypeId, input);
      await this.syncTypeFromCanvas(tx, docTypeId);
      return this.loadType(tx, docTypeId);
    });
  }

  private checkKinds(input: CanvasInput, allowed: string[]): void {
    for (const node of input.nodes) {
      if (!allowed.includes(node.kind)) throw invalid('Unknown node kind', { kind: node.kind });
    }
    const ids = new Set(input.nodes.map((n) => n.id).filter(Boolean) as string[]);
    for (const edge of input.edges) {
      if (!ids.has(edge.from) || !ids.has(edge.to)) throw invalid('An edge points at a node that is not on the canvas', { edge: 'dangling' });
      if (edge.from === edge.to) throw invalid('A node cannot point at itself', { edge: 'self' });
    }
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
          `INSERT INTO cycle_nodes (workflow_id, kind, label, icon, pos_x, pos_y, owner_kind, owner_user_id, owner_role, step_no, config)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
          [ownerId, node.kind, node.label, node.icon, node.posX, node.posY, node.ownerKind, node.ownerUserId ?? null, node.ownerRole ?? null, node.stepNo ?? null, JSON.stringify(node.config)],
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
      await tx.query(`INSERT INTO ${edgeTable} (${ownerColumn}, from_node, to_node) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [ownerId, idByIndex.get(from), idByIndex.get(to)]);
    }
  }

  /**
   * The runtime steps follow the canvas: the approval nodes in the order the edges walk them from the
   * trigger, falling back to their position on the canvas when the edges do not form a single line.
   */
  private async deriveSteps(tx: pg.PoolClient, workflowId: string): Promise<void> {
    const nodes = (await tx.query('SELECT id, kind, owner_role, step_no, config FROM cycle_nodes WHERE workflow_id = $1', [workflowId])).rows;
    const edges = (await tx.query('SELECT from_node, to_node FROM cycle_edges WHERE workflow_id = $1', [workflowId])).rows;
    const next = new Map<string, string>();
    for (const edge of edges) next.set(edge.from_node as string, edge.to_node as string);
    const byId = new Map(nodes.map((n) => [n.id as string, n]));
    const order: typeof nodes = [];
    const seen = new Set<string>();
    const start = nodes.find((n) => n.kind === 'trigger') ?? nodes.find((n) => !edges.some((e) => e.to_node === n.id));
    let cursor = start ? (start.id as string) : null;
    while (cursor && byId.has(cursor) && !seen.has(cursor)) {
      seen.add(cursor);
      const node = byId.get(cursor)!;
      if (node.kind === 'approval') order.push(node);
      cursor = next.get(cursor) ?? null;
    }
    const leftovers = nodes
      .filter((n) => n.kind === 'approval' && !seen.has(n.id as string))
      .sort((a, b) => ((a.step_no as number | null) ?? 0) - ((b.step_no as number | null) ?? 0));
    order.push(...leftovers);
    await tx.query('DELETE FROM workflow_steps WHERE workflow_id = $1', [workflowId]);
    for (const [index, node] of order.entries()) {
      const config = (node.config ?? {}) as { resolver?: string; actionKind?: string; returnTo?: string; requiresSignature?: boolean; roleCode?: string };
      const roleCode = (node.owner_role as string | null) ?? config.roleCode;
      if (!roleCode) continue;
      await tx.query(
        `INSERT INTO workflow_steps (workflow_id, step_no, role_code, resolver, action_kind, return_to, requires_signature)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [workflowId, index + 1, roleCode, config.resolver ?? 'fixed_role', config.actionKind ?? 'approve', config.returnTo ?? 'creator', config.requiresSignature === true],
      );
      await tx.query('UPDATE cycle_nodes SET step_no = $2, updated_at = now() WHERE id = $1', [node.id, index + 1]);
    }
  }

  /** The type's own paper: its field groups become the form schema, its attachment node the policy. */
  private async syncTypeFromCanvas(tx: pg.PoolClient, docTypeId: string): Promise<void> {
    const nodes = (await tx.query('SELECT kind, config FROM type_nodes WHERE doc_type_id = $1', [docTypeId])).rows;
    const fields: unknown[] = [];
    let amountRequired = false;
    let minAttachments: number | null = null;
    let workflowId: string | null = null;
    for (const node of nodes) {
      const config = (node.config ?? {}) as { fields?: unknown[]; amountRequired?: boolean; minAttachments?: number; workflowId?: string };
      if (node.kind === 'field_group') {
        if (Array.isArray(config.fields)) fields.push(...config.fields);
        if (config.amountRequired === true) amountRequired = true;
      }
      if (node.kind === 'attachment' && typeof config.minAttachments === 'number') minAttachments = config.minAttachments;
      if (node.kind === 'cycle_link' && typeof config.workflowId === 'string') workflowId = config.workflowId;
    }
    await tx.query(
      `UPDATE document_types SET form_schema = $2, min_attachments = COALESCE($3, min_attachments), workflow_id = COALESCE($4, workflow_id) WHERE id = $1`,
      [docTypeId, JSON.stringify({ amountRequired, fields }), minAttachments, workflowId],
    );
  }

  private async loadCycle(db: pg.Pool | pg.PoolClient, workflowId: string): Promise<Canvas> {
    const nodes = await db.query('SELECT * FROM cycle_nodes WHERE workflow_id = $1 ORDER BY pos_x, pos_y', [workflowId]);
    const edges = await db.query('SELECT from_node, to_node FROM cycle_edges WHERE workflow_id = $1', [workflowId]);
    return {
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
        ownerRole: (n.owner_role as string | null) ?? null,
        stepNo: (n.step_no as number | null) ?? null,
        config: (n.config ?? {}) as Record<string, unknown>,
      })),
      edges: edges.rows.map((e) => ({ from: e.from_node as string, to: e.to_node as string })),
    };
  }

  private async loadType(db: pg.Pool | pg.PoolClient, docTypeId: string): Promise<Canvas> {
    const nodes = await db.query('SELECT * FROM type_nodes WHERE doc_type_id = $1 ORDER BY pos_x, pos_y', [docTypeId]);
    const edges = await db.query('SELECT from_node, to_node FROM type_edges WHERE doc_type_id = $1', [docTypeId]);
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
      })),
      edges: edges.rows.map((e) => ({ from: e.from_node as string, to: e.to_node as string })),
    };
  }
}
