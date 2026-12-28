import type pg from 'pg';
import { invalid, notFound } from '../../shared/errors.js';
import type { Principal } from '../../domain/authorization.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { approvalOrder } from '../../domain/canvas-routing.js';
import { parseQuorum } from '../../domain/quorum.js';
import { EMPTY_STAGE_PERMISSIONS, parseStagePermissions, type StagePermissions } from '../../domain/stage-permissions.js';
import { subflowTypeCode } from '../../domain/subflow.js';
import { checkSubflowTargets } from '../subflow-canvas-validation.js';
import { CanvasService } from './canvas-service.js';
import { CYCLE_KINDS } from './canvas-inputs-and-kinds.js';
import type { CanvasInput } from './canvas-inputs-and-kinds.js';

export const __CanvasService_deriveSteps: CanvasService['deriveSteps'] = async function(this: CanvasService, tx: pg.PoolClient, workflowId: string) {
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
    const existing = (await tx.query('SELECT role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature, approval_quorum, view_role_codes, edit_role_codes, view_user_ids, edit_user_ids FROM workflow_steps WHERE workflow_id = $1', [workflowId])).rows;
    const routing = new Map(
      existing
        .filter((r) => (r.assignee_user_id as string | null) !== null || (r.role_code as string | null) !== null)
        .map((r) => [(r.assignee_user_id as string | null) ?? (r.role_code as string), r]),
    );
    // Stage matrix (#41): node config is the editor's copy; a save that does
    // not mention it keeps the stage's matrix, like its quorum.
    const matrixOf = (config: { stagePermissions?: unknown }, kept: { [key: string]: unknown } | undefined): StagePermissions =>
      config.stagePermissions !== undefined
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
      await tx.query(
        `INSERT INTO workflow_steps (workflow_id, step_no, role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature, approval_quorum,
                                     view_role_codes, edit_role_codes, view_user_ids, edit_user_ids)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          workflowId, index + 1, roleCode, assigneeUserId,
          assigneeUserId ? 'fixed_role' : (config.resolver ?? (kept?.resolver as string | undefined) ?? 'fixed_role'),
          config.actionKind ?? (kept?.action_kind as string | undefined) ?? 'approve',
          config.returnTo ?? (kept?.return_to as string | undefined) ?? 'creator',
          config.requiresSignature === true || kept?.requires_signature === true,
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
      if (node.kind === 'approval' || node.kind === 'subflow') parseStagePermissions(node.config.stagePermissions);
      if (node.kind !== 'approval') continue;
      const role = node.ownerRole ?? (node.config.roleCode as string | undefined);
      if (!role && !node.ownerUserId) throw invalid('An approval node needs a role or a named person', { nodes: 'no_holder' });
      // A quorum the engine cannot read must not silently become 1 on save.
      if (node.config.approvalQuorum !== undefined && parseQuorum(node.config.approvalQuorum) === null) {
        throw invalid('A stage quorum must be a whole number of approvers', { nodes: 'quorum' });
      }
      if (node.ownerUserId && parseQuorum(node.config.approvalQuorum) !== null && parseQuorum(node.config.approvalQuorum)! > 1) {
        throw invalid('A stage given to one named person cannot need a quorum', { nodes: 'quorum' });
      }
    }
    return withTransaction(this.pool, async (tx) => {
      const wf = await tx.query('SELECT id, code, name, terminal_state FROM workflows WHERE id = $1', [workflowId]);
      if (wf.rowCount === 0) throw notFound('Cycle not found');
      // A matrix naming a role or person that does not exist would promise
      // access nobody can use; refuse it at save, like a holderless stage.
      for (const node of input.nodes) {
        const matrix = parseStagePermissions(node.config.stagePermissions);
        const roleCodes = [...new Set([...matrix.viewRoleCodes, ...matrix.editRoleCodes])];
        if (roleCodes.length > 0) {
          const found = await tx.query('SELECT code FROM roles WHERE code = ANY($1::text[]) AND active', [roleCodes]);
          if (found.rowCount !== roleCodes.length) throw invalid('Stage permissions name a role that does not exist', { stagePermissions: 'role' });
        }
        const userIds = [...new Set([...matrix.viewUserIds, ...matrix.editUserIds])];
        if (userIds.length > 0) {
          const found = await tx.query("SELECT id FROM users WHERE id = ANY($1::uuid[]) AND status = 'active'", [userIds]);
          if (found.rowCount !== userIds.length) throw invalid('Stage permissions name a person who does not exist', { stagePermissions: 'person' });
        }
      }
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
  };
