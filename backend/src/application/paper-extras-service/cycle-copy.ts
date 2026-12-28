import { forbidden, notFound } from '../../shared/errors.js';
import type { Principal } from '../../domain/authorization.js';
import { can } from '../../domain/capabilities.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { PaperExtrasService } from './paper-extras-service.js';

/**
   * Copy a cycle (#7): a new workflow with the same stages, canvas (node comments included,
   * they live in node config) and terminal state, under a fresh code. No document type points
   * at the copy until a manager links one, and papers on the original never move.
   */
  export const __PaperExtrasService_copyCycle: PaperExtrasService['copyCycle'] = async function(this: PaperExtrasService, p: Principal, workflowId: string, name?: string) {
    if (!can(p, 'admin.documentTypes')) throw forbidden('Only the CFO, the GM or the Administrator can copy a cycle');
    return withTransaction(this.pool, async (tx) => {
      const source = await tx.query('SELECT id, code, name, terminal_state FROM workflows WHERE id = $1', [workflowId]);
      if (source.rowCount === 0) throw notFound('Cycle not found');
      const row = source.rows[0] as { code: string; name: string; terminal_state: string };
      let code = `${row.code}_copy`;
      for (let n = 2; (await tx.query('SELECT 1 FROM workflows WHERE code = $1', [code])).rowCount; n += 1) {
        code = `${row.code}_copy${n}`;
      }
      const made = await tx.query('INSERT INTO workflows (code, name, terminal_state) VALUES ($1, $2, $3) RETURNING id',
        [code, name?.trim() || `${row.name} (copy)`, row.terminal_state]);
      const newId = made.rows[0].id as string;
      await tx.query(
        `INSERT INTO workflow_steps (workflow_id, step_no, role_code, assignee_user_id, resolver, action_kind,
                                     return_to, requires_signature, sla_hours, approval_quorum,
                                     view_role_codes, edit_role_codes, view_user_ids, edit_user_ids)
         SELECT $2, step_no, role_code, assignee_user_id, resolver, action_kind,
                return_to, requires_signature, sla_hours, approval_quorum,
                view_role_codes, edit_role_codes, view_user_ids, edit_user_ids
           FROM workflow_steps WHERE workflow_id = $1`,
        [workflowId, newId],
      );
      const nodes = await tx.query('SELECT * FROM cycle_nodes WHERE workflow_id = $1', [workflowId]);
      const idMap = new Map<string, string>();
      for (const node of nodes.rows) {
        const inserted = await tx.query(
          `INSERT INTO cycle_nodes (workflow_id, kind, label, icon, pos_x, pos_y, owner_kind, owner_user_id,
                                    owner_role, step_no, config, condition, spawns)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
          [newId, node.kind, node.label, node.icon, node.pos_x, node.pos_y, node.owner_kind,
           node.owner_user_id, node.owner_role, node.step_no,
           JSON.stringify(node.config ?? {}),
           node.condition ? JSON.stringify(node.condition) : null,
           JSON.stringify(node.spawns ?? [])],
        );
        idMap.set(node.id as string, inserted.rows[0].id as string);
      }
      const edges = await tx.query('SELECT from_node, to_node, branch FROM cycle_edges WHERE workflow_id = $1', [workflowId]);
      for (const edge of edges.rows) {
        const from = idMap.get(edge.from_node as string);
        const to = idMap.get(edge.to_node as string);
        if (from && to) {
          await tx.query('INSERT INTO cycle_edges (workflow_id, from_node, to_node, branch) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
            [newId, from, to, edge.branch ?? null]);
        }
      }
      await this.audit.append(tx, {
        actorId: p.id, entity: 'workflow', entityId: newId, action: 'copy',
        before: { workflowId, code: row.code }, after: { workflowId: newId, code },
      });
      return { id: newId, code, name: name?.trim() || `${row.name} (copy)` };
    });
};
