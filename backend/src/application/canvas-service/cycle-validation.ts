import type pg from 'pg';
import { invalid } from '../../shared/errors.js';
import { parseQuorum } from '../../domain/quorum.js';
import { parseStagePermissions } from '../../domain/stage-permissions.js';
import { subflowTypeCode } from '../../domain/subflow.js';
import { checkSubflowTargets } from '../subflow-canvas-validation.js';
import type { CanvasInput } from './canvas-inputs-and-kinds.js';

/**
 * The shape a cycle board must have before it can be stored at all. Saving a board writes a
 * draft and publishing applies it, and both run this: a draft that could never be published
 * would sit in the history looking like a route, so it is refused when it is saved.
 */
/** The cards that hold a person: an approval card saved before the split, and the two that replaced it. */
const APPROVAL_KINDS = new Set(['approval', 'sign', 'review']);

export function checkCycleShape(input: CanvasInput): void {
  // A cycle with no stage at all would leave every paper of its type unable to move, so it is
  // refused here rather than discovered at submit. A subflow is a stage: the paper waits there
  // on the linked paper, so a cycle that only invokes another cycle is a route.
  if (input.nodes.filter((n) => APPROVAL_KINDS.has(n.kind) || n.kind === 'subflow').length === 0) {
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
    if (APPROVAL_KINDS.has(node.kind) || node.kind === 'subflow') parseStagePermissions(node.config.stagePermissions);
    if (!APPROVAL_KINDS.has(node.kind)) continue;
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
}

/**
 * The same shape, checked against the database: a matrix or a subflow that names something that
 * does not exist would promise access nobody can use. Needs the transaction the save runs in.
 */
export async function checkCycleReferences(tx: pg.PoolClient, workflowId: string, input: CanvasInput): Promise<void> {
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
  // The start card names the paper it raises, picked from the types that exist - never a name typed
  // in. A code that is gone or switched off would leave a card that raises nothing.
  const paperCodes = [...new Set(input.nodes
    .filter((n) => n.kind === 'trigger' || n.kind === 'paper')
    .map((n) => (n.config as { documentTypeCode?: unknown }).documentTypeCode)
    .filter((code): code is string => typeof code === 'string' && code.length > 0))];
  if (paperCodes.length > 0) {
    const found = await tx.query('SELECT code FROM document_types WHERE code = ANY($1::text[]) AND enabled', [paperCodes]);
    if (found.rowCount !== paperCodes.length) {
      throw invalid('The start card names a paper that does not exist or is switched off', { paper: 'unknown_type' });
    }
  }
}
