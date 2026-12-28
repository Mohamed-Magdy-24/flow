import { __CanvasService_deriveSteps as __delegate_CanvasService_deriveSteps, __CanvasService_saveCycle as __delegate_CanvasService_saveCycle } from './cycle-derivation.js';
import { __CanvasService_writeCanvas as __delegate_CanvasService_writeCanvas, __CanvasService_listCycles as __delegate_CanvasService_listCycles, __CanvasService_ensureCycleCanvas as __delegate_CanvasService_ensureCycleCanvas, __CanvasService_loadCycle as __delegate_CanvasService_loadCycle } from './cycle-canvas-storage.js';
import { __CanvasService_ensureTypeCanvas as __delegate_CanvasService_ensureTypeCanvas, __CanvasService_checkKinds as __delegate_CanvasService_checkKinds, __CanvasService_syncTypeFromCanvas as __delegate_CanvasService_syncTypeFromCanvas, __CanvasService_stepsSignature as __delegate_CanvasService_stepsSignature } from './type-canvas-sync.js';
import type pg from 'pg';
import { forbidden, invalid, notFound } from '../../shared/errors.js';
import type { Principal } from '../../domain/authorization.js';
import { can } from '../../domain/capabilities.js';
import { defaultStatuses, statusesForCycle } from '../../domain/document-statuses.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { DocumentStatusRepository } from '../../infrastructure/repositories/document-status-repository.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { stageGrant } from '../stage-holders.js';
import type { Canvas } from './type-canvas-sync.js';
import { TYPE_KINDS } from './canvas-inputs-and-kinds.js';
import { checkCycleReferences, checkCycleShape } from './cycle-validation.js';
import type { CanvasInput } from './canvas-inputs-and-kinds.js';

export class CanvasService {
constructor(
     readonly pool: pg.Pool,
     readonly statuses: DocumentStatusRepository,
     readonly audit: AuditRepository,
  ) {}
 requireManager(p: Principal): void {
    if (!can(p, 'admin.documentTypes')) throw forbidden('Only the CFO, the GM or the Administrator can edit a cycle');
  }
 async versionWorkflow(tx: pg.PoolClient, actorId: string, workflowId: string, code: string, name: string, terminalState: string): Promise<string> {
    const n = Number((await tx.query('SELECT count(*) AS n FROM workflows WHERE code LIKE $1', [`${code}\_v%`])).rows[0].n);
    const made = await tx.query('INSERT INTO workflows (code, name, terminal_state) VALUES ($1,$2,$3) RETURNING id', [
      `${code}_v${n + 1}`,
      name,
      terminalState,
    ]);
    const newId = made.rows[0].id as string;
    await tx.query('UPDATE document_types SET workflow_id = $2 WHERE workflow_id = $1', [workflowId, newId]);
    // The type canvas carries the cycle it points at as a cycle_link node, and saving that
    // canvas copies the node back onto the type. Moving the type without moving the node left
    // the old workflow id sitting in the canvas, so the next save of the paper's canvas pointed
    // the type back at the previous cycle without saying so.
    await tx.query(
      `UPDATE type_nodes SET config = jsonb_set(config, '{workflowId}', to_jsonb($1::text)), updated_at = now()
        WHERE kind = 'cycle_link' AND doc_type_id IN (SELECT id FROM document_types WHERE workflow_id = $1)`,
      [newId],
    );
    // A version nobody can see in the log is the sort of change that gets argued about later.
    await this.audit.append(tx, { actorId, entity: 'workflow', entityId: newId, action: 'version', before: { workflowId }, after: { workflowId: newId } });
    return newId;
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
 async syncTypeStatuses(tx: pg.PoolClient, workflowId: string): Promise<void> {
    const steps = await tx.query('SELECT step_no FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no', [workflowId]);
    const derived = defaultStatuses(steps.rows.map((row) => ({ stepNo: row.step_no as number })));
    const types = await tx.query('SELECT id FROM document_types WHERE workflow_id = $1', [workflowId]);
    for (const row of types.rows) {
      const id = row.id as string;
      const existing = await this.statuses.forType(tx, id);
      await this.statuses.replace(tx, id, statusesForCycle(existing, derived));
    }
  }
 async withStageGrants(db: pg.Pool | pg.PoolClient, canvas: Canvas, stepByNo: Map<number, string>): Promise<Canvas> {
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
 async loadType(db: pg.Pool | pg.PoolClient, docTypeId: string): Promise<Canvas> {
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
        config: (n.config ?? {}) as {[key: string]: unknown},
        condition: null,
        stageGrant: null,
      })),
      edges: edges.rows.map((e) => ({ from: e.from_node as string, to: e.to_node as string, branch: null })),
    };
  }

  deriveSteps(tx: pg.PoolClient, workflowId: string): Promise<void> { return __delegate_CanvasService_deriveSteps.call(this, tx, workflowId); }
  saveCycle(p: Principal, workflowId: string, input: CanvasInput): Promise<Canvas> { return __delegate_CanvasService_saveCycle.call(this, p, workflowId, input); }
  writeCanvas(tx: pg.PoolClient, which: 'cycle' | 'type', ownerId: string, input: CanvasInput): Promise<void> { return __delegate_CanvasService_writeCanvas.call(this, tx, which, ownerId, input); }
  listCycles(p: Principal): Promise<Array<Canvas & { code: string; name: string; nameEn: string; nameAr: string; terminalState: string; stepCount: number; docTypeCode: string | null; inUse: boolean }>> { return __delegate_CanvasService_listCycles.call(this, p); }
  ensureCycleCanvas(workflowId: string): Promise<void> { return __delegate_CanvasService_ensureCycleCanvas.call(this, workflowId); }
  loadCycle(db: pg.Pool | pg.PoolClient, workflowId: string): Promise<Canvas> { return __delegate_CanvasService_loadCycle.call(this, db, workflowId); }
  ensureTypeCanvas(docTypeId: string): Promise<void> { return __delegate_CanvasService_ensureTypeCanvas.call(this, docTypeId); }
  checkKinds(input: CanvasInput, allowed: string[], which: 'cycle' | 'type'): void { return __delegate_CanvasService_checkKinds.call(this, input, allowed, which); }
  syncTypeFromCanvas(tx: pg.PoolClient, docTypeId: string): Promise<void> { return __delegate_CanvasService_syncTypeFromCanvas.call(this, tx, docTypeId); }
  stepsSignature(tx: pg.PoolClient, workflowId: string): Promise<string> { return __delegate_CanvasService_stepsSignature.call(this, tx, workflowId); }
  // cycle_versions carries a context-required restrictive RLS policy (migration 112):
  // its queries run in a transaction so the tenant GUCs are pinned, never as bare pool queries.
  async saveCycleDraft(p: Principal, workflowId: string, input: CanvasInput) {
    this.requireManager(p); this.checkKinds(input, ["trigger", "approval", "action", "subflow"], "cycle");
    // A draft is validated exactly like a publish: a board that could never be published must not
    // sit in the history looking like a route.
    checkCycleShape(input);
    const ids = new Set(input.nodes.map((n) => n.id));
    if (input.nodes.length === 0 || ids.size !== input.nodes.length) throw invalid("Draft needs unique nodes", { nodes: "invalid" });
    for (const e of input.edges) if (!ids.has(e.from) || !ids.has(e.to)) throw invalid("Draft edge endpoint missing", { edges: "invalid" });
    return withTransaction(this.pool, async (tx) => {
      const wf = await tx.query('SELECT id FROM workflows WHERE id = $1', [workflowId]);
      if (wf.rowCount === 0) throw notFound('Cycle not found');
      await checkCycleReferences(tx, workflowId, input);
      // A save is a version, not an overwrite: the open draft is replaced by the next number so
      // the history shows what was saved when. Nothing reaches a live paper until it is published.
      await tx.query("DELETE FROM cycle_versions WHERE workflow_id = $1 AND state = 'draft'", [workflowId]);
      const r = await tx.query(
        "INSERT INTO cycle_versions (workflow_id, version, state, canvas, created_by) VALUES ($1, COALESCE((SELECT max(version) FROM cycle_versions WHERE workflow_id=$1),0)+1, 'draft', $2, $3) RETURNING version, state",
        [workflowId, JSON.stringify(input), p.id],
      );
      return r.rows[0];
    });
  }
  async cycleHistory(p: Principal, workflowId: string) {
    this.requireManager(p);
    const r = await withTransaction(this.pool, (tx) => tx.query("SELECT version, state, canvas, created_by, created_at, published_at FROM cycle_versions WHERE workflow_id=$1 ORDER BY version DESC", [workflowId]));
    return r.rows;
  }
  async publishCycleDraft(p: Principal, workflowId: string) {
    this.requireManager(p);
    const r = await withTransaction(this.pool, (tx) => tx.query("SELECT version, canvas FROM cycle_versions WHERE workflow_id=$1 AND state=$2", [workflowId, "draft"]));
    if (r.rows.length === 0) throw notFound("No cycle draft to publish");
    const saved = await this.saveCycle(p, workflowId, r.rows[0].canvas as CanvasInput);
    await withTransaction(this.pool, async (tx) => {
      await tx.query("UPDATE cycle_versions SET state=$3, published_at=now(), published_by=$4 WHERE workflow_id=$1 AND version=$2", [workflowId, r.rows[0].version, "published", p.id]);
      await this.audit.append(tx, { actorId: p.id, entity: 'workflow', entityId: workflowId, action: 'publish_cycle', before: { version: r.rows[0].version, state: 'draft' }, after: { version: r.rows[0].version, state: 'published', publishedBy: p.id } });
    });
    return { version: r.rows[0].version, canvas: saved };
  }
  async rollbackCycle(p: Principal, workflowId: string, version: number) {
    this.requireManager(p);
    const r = await withTransaction(this.pool, (tx) => tx.query("SELECT canvas FROM cycle_versions WHERE workflow_id=$1 AND version=$2 AND state=$3", [workflowId, version, "published"]));
    if (r.rows.length === 0) throw notFound("Published cycle version not found");
    const saved = await this.saveCycle(p, workflowId, r.rows[0].canvas as CanvasInput);
    const n = await withTransaction(this.pool, async (tx) => {
      const made = await tx.query("INSERT INTO cycle_versions (workflow_id, version, state, canvas, created_by, published_at, published_by) VALUES ($1, COALESCE((SELECT max(version) FROM cycle_versions WHERE workflow_id=$1),0)+1, $2, $3, $4, now(), $4) RETURNING version", [workflowId, "published", JSON.stringify(r.rows[0].canvas), p.id]);
      await this.audit.append(tx, { actorId: p.id, entity: 'workflow', entityId: workflowId, action: 'rollback_cycle', before: { rolledBackTo: version }, after: { version: made.rows[0].version, rolledBackTo: version, publishedBy: p.id } });
      return made;
    });
    return { version: n.rows[0].version, rolledBackTo: version, canvas: saved };
  }
}
