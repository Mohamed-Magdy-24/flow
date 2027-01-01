import type pg from 'pg';
import type { Principal } from '../../domain/authorization.js';
import { withTransaction } from '../../infrastructure/db/pool.js';

import { CanvasService } from './canvas-service.js';
import type { Canvas, CanvasNode } from './type-canvas-sync.js';
import { spawnsOf } from './canvas-inputs-and-kinds.js';
import type { CanvasInput } from './canvas-inputs-and-kinds.js';

export const __CanvasService_writeCanvas: CanvasService['writeCanvas'] = async function(this: CanvasService, tx: pg.PoolClient, which: 'cycle' | 'type', ownerId: string, input: CanvasInput) {
    const edgeTable = which === 'cycle' ? 'cycle_edges' : 'type_edges';
    const ownerColumn = which === 'cycle' ? 'workflow_id' : 'doc_type_id';
    await tx.query(`DELETE FROM ${edgeTable} WHERE ${ownerColumn} = $1`, [ownerId]);
    // The client may send ids it made up for new nodes; keep a stable index so edges can be rebuilt.
    const idByIndex = new Map<number, string>();
    if (which === 'cycle') {
      // A cycle node is not only a drawing: document_links points at it, and that column is
      // ON DELETE SET NULL. Deleting every node to re-insert it (which this did) silently forgot
      // the stage a linked paper was raised at, on every save. The nodes a client sends back are
      // updated where they stand, so the row - and the id the link holds - survives the save.
      const existing = new Set((await tx.query('SELECT id FROM cycle_nodes WHERE workflow_id = $1', [ownerId])).rows.map((r) => r.id as string));
      // Stage numbers are unique per cycle, so they are cleared before they are written back: a
      // board that swaps two stages would otherwise collide with the number the other one holds.
      await tx.query('UPDATE cycle_nodes SET step_no = NULL WHERE workflow_id = $1', [ownerId]);
      const kept = new Set<string>();
      for (const [index, node] of input.nodes.entries()) {
        const values = [
          node.kind, node.label, node.icon, node.posX, node.posY,
          // A subflow stage is held by nobody, whatever the client sent as its owner.
          node.kind === 'subflow' || node.kind === 'paper' ? 'none' : node.ownerKind,
          node.kind === 'subflow' || node.kind === 'paper' ? null : (node.ownerUserId ?? null),
          node.kind === 'subflow' || node.kind === 'paper' ? null : (node.ownerRole ?? null),
          node.stepNo ?? null, JSON.stringify(node.config), node.condition ? JSON.stringify(node.condition) : null,
          // The papers a stage raises live in their own column: that is the one the engine reads
          // when the stage is approved, so the panel and the engine share one source of truth.
          JSON.stringify(spawnsOf(node.config)),
        ];
        if (node.id && existing.has(node.id)) {
          await tx.query(
            `UPDATE cycle_nodes SET kind = $2, label = $3, icon = $4, pos_x = $5, pos_y = $6, owner_kind = $7,
                    owner_user_id = $8, owner_role = $9, step_no = $10, config = $11, condition = $12,
                    spawns = $13, updated_at = now()
              WHERE id = $1 AND workflow_id = $14`,
            [node.id, ...values, ownerId],
          );
          kept.add(node.id); idByIndex.set(index, node.id); continue;
        }
        const r = await tx.query(
          `INSERT INTO cycle_nodes (workflow_id, kind, label, icon, pos_x, pos_y, owner_kind, owner_user_id, owner_role, step_no, config, condition, spawns)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
          [ownerId, ...values],
        );
        kept.add(r.rows[0].id as string); idByIndex.set(index, r.rows[0].id as string);
      }
      const gone = [...existing].filter((id) => !kept.has(id));
      if (gone.length > 0) await tx.query('DELETE FROM cycle_nodes WHERE id = ANY($1::uuid[])', [gone]);
    } else {
      for (const [index, node] of input.nodes.entries()) {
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
  };

export const __CanvasService_listCycles: CanvasService['listCycles'] = async function(this: CanvasService, p: Principal) {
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
  };

export const __CanvasService_ensureCycleCanvas: CanvasService['ensureCycleCanvas'] = async function(this: CanvasService, workflowId: string) {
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
  };

export const __CanvasService_loadCycle: CanvasService['loadCycle'] = async function(this: CanvasService, db: pg.Pool | pg.PoolClient, workflowId: string) {
    const nodes = await db.query('SELECT cn.*, u.full_name AS owner_name FROM cycle_nodes cn LEFT JOIN users u ON u.id = cn.owner_user_id WHERE cn.workflow_id = $1 ORDER BY cn.pos_x, cn.pos_y', [workflowId]);
    const edges = await db.query('SELECT from_node, to_node, branch FROM cycle_edges WHERE workflow_id = $1', [workflowId]);
    const runtimeSteps = await db.query<{ id: string; step_no: number; view_role_codes: string[]; edit_role_codes: string[]; view_user_ids: string[]; edit_user_ids: string[] }>(
      'SELECT id, step_no, view_role_codes, edit_role_codes, view_user_ids, edit_user_ids FROM workflow_steps WHERE workflow_id = $1', [workflowId]);
    const matrixByNo = new Map(runtimeSteps.rows.map((r) => [r.step_no, {
      viewRoleCodes: r.view_role_codes ?? [], editRoleCodes: r.edit_role_codes ?? [],
      viewUserIds: r.view_user_ids ?? [], editUserIds: r.edit_user_ids ?? [],
    }]));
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
        config: {
          ...((n.config ?? {}) as {[key: string]: unknown}),
          spawns: (n.spawns ?? []) as unknown[],
          // The runtime step is the matrix the engine enforces; the board shows that, not a stale node copy.
          ...((n.step_no as number | null) !== null && matrixByNo.has(n.step_no as number)
            ? { stagePermissions: matrixByNo.get(n.step_no as number) } : {}),
        },
        condition: (n.condition ?? null) as {[key: string]: unknown} | null,
        stageGrant: null,
      })),
      edges: edges.rows.map((e) => ({ from: e.from_node as string, to: e.to_node as string, branch: (e.branch as 'true' | 'false' | null) ?? null })),
    };
    return this.withStageGrants(db, canvas, stepByNo);
  };
