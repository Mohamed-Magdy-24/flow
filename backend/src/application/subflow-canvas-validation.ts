import type pg from 'pg';
import { invalid } from '../shared/errors.js';
import { subflowCycle, subflowTypeCode } from '../domain/subflow.js';

/**
 * The paper types a canvas invokes must exist, must not be the type whose cycle this is, and
 * must not lead back here through their own subflows. Checked at save, where the person drawing
 * the loop can still undo it, instead of at runtime with a paper already waiting.
 */
export async function checkSubflowTargets(
  tx: pg.PoolClient,
  workflowId: string,
  proposed: readonly string[],
): Promise<void> {
  if (proposed.length === 0) return;
  const types = await tx.query<{ code: string; workflow_id: string; enabled: boolean }>(
    'SELECT code, workflow_id, enabled FROM document_types',
  );
  const byCode = new Map(types.rows.map((t) => [t.code, t]));
  for (const code of proposed) {
    const target = byCode.get(code);
    if (!target || !target.enabled) {
      throw invalid(`A subflow stage invokes a ${code} paper, and no enabled document type carries that code`, { subflow: 'unknown_type' });
    }
    if (target.workflow_id === workflowId) {
      throw invalid(`A subflow stage cannot invoke its own cycle (${code})`, { subflow: 'self_reference' });
    }
  }
  // The reference graph as it would stand after this save: every type's invocations, with the
  // types running this cycle taking the proposed ones in place of what they invoke today.
  const nodes = await tx.query<{ workflow_id: string; config: {[key: string]: unknown} }>(
    "SELECT workflow_id, config FROM cycle_nodes WHERE kind = 'subflow'",
  );
  const byWorkflow = new Map<string, string[]>();
  for (const row of nodes.rows) {
    const code = subflowTypeCode(row.config);
    if (code) byWorkflow.set(row.workflow_id, [...(byWorkflow.get(row.workflow_id) ?? []), code]);
  }
  const references = new Map<string, string[]>();
  for (const type of types.rows) {
    references.set(type.code, type.workflow_id === workflowId ? [...proposed] : (byWorkflow.get(type.workflow_id) ?? []));
  }
  const cycle = subflowCycle(references);
  if (cycle) {
    throw invalid(`These subflow stages invoke each other in a loop: ${cycle.join(' -> ')}`, { subflow: 'cycle' });
  }
}
