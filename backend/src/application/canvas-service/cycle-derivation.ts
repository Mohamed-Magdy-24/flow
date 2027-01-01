import type pg from 'pg';
import { notFound } from '../../shared/errors.js';
import type { Principal } from '../../domain/authorization.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { approvalOrder } from '../../domain/canvas-routing.js';
import { parseQuorum } from '../../domain/quorum.js';
import { EMPTY_STAGE_PERMISSIONS, parseStagePermissions, type StagePermissions } from '../../domain/stage-permissions.js';
import { CanvasService } from './canvas-service.js';
import { checkCycleReferences, checkCycleShape } from './cycle-validation.js';
import { CYCLE_KINDS } from './canvas-inputs-and-kinds.js';
import type { CanvasInput } from './canvas-inputs-and-kinds.js';

/**
 * Whether the holder of this stage must sign. A signing card always does and a review card never
 * does, whatever its config says; a card saved before the split keeps the choice it was given.
 */
function signatureRequired(kind: string, config: { requiresSignature?: boolean }, kept: { [key: string]: unknown } | undefined): boolean {
  if (kind === 'sign') return true;
  if (kind === 'review') return false;
  return config.requiresSignature === true || kept?.requires_signature === true;
}

export const __CanvasService_deriveSteps: CanvasService['deriveSteps'] = async function(this: CanvasService, tx: pg.PoolClient, workflowId: string) {
    const nodes = (await tx.query('SELECT id, kind, owner_role, owner_user_id, step_no, config, pos_x, pos_y, condition FROM cycle_nodes WHERE workflow_id = $1', [workflowId])).rows;
    const edges = (await tx.query('SELECT from_node, to_node, branch FROM cycle_edges WHERE workflow_id = $1', [workflowId])).rows;
    // Both sides of a condition are real stages and both are numbered, true side first. The old
    // single-line walk followed whichever edge the database returned last and left the other side
    // as a leftover, so numbering — and the route papers took — depended on row order.
    const byId = new Map(nodes.map((n) => [n.id as string, n]));
    /**
     * Where the false side of this card sends a returned paper: the holder of the card it names.
     * Null when the card draws no false side, so a stage that never had one keeps the return it
     * already had rather than being reset to the creator.
     */
    const returnTargetOf = (nodeId: string): string | null => {
      const falseEdge = edges.find((e) => e.from_node === nodeId && e.branch === 'false');
      if (!falseEdge) return null;
      const target = byId.get(falseEdge.to_node as string);
      return (target?.owner_role as string | null) ?? 'creator';
    };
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
    const existing = (await tx.query('SELECT role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature, approval_quorum, view_role_codes, edit_role_codes, view_user_ids, edit_user_ids FROM workflow_steps WHERE workflow_id = $1', [workflowId])).rows;
    // The paper card can own the stage matrix: his words are that the roles belong to the paper, not
    // to the approval card. It owns them when the board's stages either carry no lists of their own or
    // carry exactly the paper's - so nothing widens. A board whose stages differ keeps them per stage,
    // and the card says so instead of one list pretending to cover the others.
    const paperCard = nodes.find((n) => n.kind === 'paper');
    const paperMatrix = paperCard ? parseStagePermissions((paperCard.config as { stagePermissions?: unknown }).stagePermissions) : null;
    const sameLists = (a: StagePermissions, b: StagePermissions): boolean => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
    const canonical = (m: StagePermissions) => [m.viewRoleCodes, m.editRoleCodes, m.viewUserIds, m.editUserIds].map((list) => [...list].sort());
    const ownLists = nodes
      .filter((n) => n.kind === 'approval' || n.kind === 'sign' || n.kind === 'review')
      .map((n) => (n.config as { stagePermissions?: unknown }).stagePermissions)
      .filter((value) => value !== undefined)
      .map((value) => parseStagePermissions(value))
      // A stage that carries nothing of its own is not a stage that disagrees: it has no lists to
      // disagree with.
      .filter((m) => [m.viewRoleCodes, m.editRoleCodes, m.viewUserIds, m.editUserIds].some((list) => list.length > 0));
    const stagesAgree = paperMatrix !== null && ownLists.every((own) => sameLists(own, paperMatrix));
    const ownedMatrix = stagesAgree ? paperMatrix : null;
    const routing = new Map(
      existing
        .filter((r) => (r.assignee_user_id as string | null) !== null || (r.role_code as string | null) !== null)
        .map((r) => [(r.assignee_user_id as string | null) ?? (r.role_code as string), r]),
    );
    // Stage matrix (#41): node config is the editor's copy; a save that does
    // not mention it keeps the stage's matrix, like its quorum.
    const matrixOf = (config: { stagePermissions?: unknown }, kept: { [key: string]: unknown } | undefined): StagePermissions =>
      ownedMatrix !== null
        ? ownedMatrix
        : config.stagePermissions !== undefined
        ? parseStagePermissions(config.stagePermissions)
        : kept
          ? {
              viewRoleCodes: (kept.view_role_codes as string[] | null) ?? [],
              editRoleCodes: (kept.edit_role_codes as string[] | null) ?? [],
              viewUserIds: (kept.view_user_ids as string[] | null) ?? [],
              editUserIds: (kept.edit_user_ids as string[] | null) ?? [],
            }
          : EMPTY_STAGE_PERMISSIONS;
    await tx.query('DELETE FROM workflow_steps WHERE workflow_id = $1', [workflowId]);
    // Stage numbers are unique per cycle, so they are cleared before the new order is written;
    // otherwise renumbering a board collides with the number a stage still holds.
    await tx.query('UPDATE cycle_nodes SET step_no = NULL WHERE workflow_id = $1', [workflowId]);
    for (const [index, node] of order.entries()) {
      const config = (node.config ?? {}) as { resolver?: string; actionKind?: string; returnTo?: string; requiresSignature?: boolean; roleCode?: string; approvalQuorum?: unknown; stagePermissions?: unknown };
      if (node.kind === 'paper') {
        // A paper card marks where a paper is raised: nothing waits there, so no step is derived and
        // the card is not numbered. Its two sides stay as drawn.
        await tx.query('UPDATE cycle_nodes SET step_no = NULL WHERE id = $1', [node.id]);
        continue;
      }
      if (node.kind === 'subflow') {
        // Held by nobody: the step exists so the paper has somewhere to wait, and its outcome
        // arrives from the linked paper, never from a person deciding this stage.
        const subflowMatrix = matrixOf(config, undefined);
        await tx.query(
          `INSERT INTO workflow_steps (workflow_id, step_no, role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature,
                                       view_role_codes, edit_role_codes, view_user_ids, edit_user_ids)
           VALUES ($1,$2,NULL,NULL,'fixed_role','subflow','creator',false,$3,$4,$5,$6)`,
          [workflowId, index + 1, [...subflowMatrix.viewRoleCodes], [...subflowMatrix.editRoleCodes],
           [...subflowMatrix.viewUserIds], [...subflowMatrix.editUserIds]],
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
      // Parallel approval (#15): the quorum is stage data on the node. A save
      // that does not mention it keeps the stage's quorum, like its signature
      // requirement; a named-person stage is one seat, so it always runs at 1.
      const approvalQuorum = assigneeUserId
        ? 1
        : (parseQuorum(config.approvalQuorum) ?? parseQuorum(kept?.approval_quorum) ?? 1);
      const matrix = matrixOf(config, kept as { [key: string]: unknown } | undefined);
      // A stage that draws two outcomes says where a returned paper goes: the false side's holder.
      // Nothing else about the return changes - a paper still goes back to a role, or to whoever
      // raised it when the false side points at the trigger or at a named person.
      // Only a stage whose outcome is the decision itself sends a returned paper down its false
      // side. A stage that carries a field condition uses that false side to carry a paper on, so
      // its return target stays what it was.
      const drawnReturn = node.condition ? null : returnTargetOf(node.id as string);
      const returnTo = config.returnTo ?? drawnReturn ?? (kept?.return_to as string | undefined) ?? 'creator';
      await tx.query(
        `INSERT INTO workflow_steps (workflow_id, step_no, role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature, approval_quorum,
                                     view_role_codes, edit_role_codes, view_user_ids, edit_user_ids)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          workflowId, index + 1, roleCode, assigneeUserId,
          assigneeUserId ? 'fixed_role' : (config.resolver ?? (kept?.resolver as string | undefined) ?? 'fixed_role'),
          config.actionKind ?? (kept?.action_kind as string | undefined) ?? 'approve',
          returnTo,
          signatureRequired(node.kind as string, config, kept as { [key: string]: unknown } | undefined),
          approvalQuorum,
          [...matrix.viewRoleCodes], [...matrix.editRoleCodes], [...matrix.viewUserIds], [...matrix.editUserIds],
        ],
      );
      await tx.query('UPDATE cycle_nodes SET step_no = $2, updated_at = now() WHERE id = $1', [node.id, index + 1]);
    }
  };

export const __CanvasService_saveCycle: CanvasService['saveCycle'] = async function(this: CanvasService, p: Principal, workflowId: string, input: CanvasInput) {
    this.requireManager(p);
    this.checkKinds(input, CYCLE_KINDS, 'cycle');
    checkCycleShape(input);
    return withTransaction(this.pool, async (tx) => {
      const wf = await tx.query('SELECT id, code, name, terminal_state FROM workflows WHERE id = $1', [workflowId]);
      if (wf.rowCount === 0) throw notFound('Cycle not found');
      await checkCycleReferences(tx, workflowId, input);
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
  };
