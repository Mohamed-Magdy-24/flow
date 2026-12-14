import type pg from 'pg';
import { DEFAULT_WORKFLOWS } from '../../domain/workflow.js';
import { defaultStatuses, labelStatuses, seededStatusName } from '../../domain/document-statuses.js';
import type { FormSchema } from '../../domain/form-schema.js';
import { withTransaction } from './pool.js';
import { ROLE } from '../../domain/roles.js';

/**
 * Demonstration configuration: the cycles and document types the demo accounts use. None of this is
 * real content: it is a stand-in so the app can be tried out, and it is never seeded into a fresh
 * installation unless SEED_DEMO is on. The real document types and cycles come from the factory's own
 * papers, created by the GM and the CFO.
 */
export interface TypeSeed {
  code: string;
  nameEn: string;
  nameAr: string;
  workflow: string;
  creatorRoles: string[];
  schema: FormSchema;
}

export const DEMO_TYPES: TypeSeed[] = [
  {
    code: 'PR',
    nameEn: 'Purchase Requisition',
    nameAr: 'طلب شراء',
    workflow: 'PR_2',
    creatorRoles: [ROLE.STANDARD_USER],
    schema: {
      amountRequired: false,
      fields: [
        { key: 'description', type: 'longtext', required: true, labelKey: 'forms.pr.description', labelEn: 'What is needed', labelAr: 'المطلوب' },
        { key: 'requiredBy', type: 'date', required: true, labelKey: 'forms.pr.requiredBy', labelEn: 'Required by', labelAr: 'مطلوب قبل' },
        { key: 'justification', type: 'longtext', required: false, labelKey: 'forms.pr.justification', labelEn: 'Justification', labelAr: 'المبررات' },
      ],
    },
  },
  {
    code: 'CDV',
    nameEn: 'Cash Disbursement Voucher',
    nameAr: 'إذن صرف نقدية',
    workflow: 'FULL_9',
    creatorRoles: [ROLE.STANDARD_USER],
    schema: {
      amountRequired: true,
      fields: [
        { key: 'payee', type: 'text', required: true, labelKey: 'forms.cdv.payee', labelEn: 'Payee', labelAr: 'المورد', maxLength: 200 },
        { key: 'paymentMethod', type: 'select', required: true, labelKey: 'forms.cdv.paymentMethod', labelEn: 'Payment method', labelAr: 'طريقة الصرف', options: ['cash', 'cheque', 'transfer'] },
        { key: 'purpose', type: 'longtext', required: true, labelKey: 'forms.cdv.purpose', labelEn: 'Purpose', labelAr: 'الوصف' },
      ],
    },
  },
  {
    code: 'PCV',
    nameEn: 'Petty Cash Voucher',
    nameAr: 'إذن صرف عهدة',
    workflow: 'FULL_9',
    creatorRoles: [ROLE.STANDARD_USER],
    schema: {
      amountRequired: true,
      fields: [
        { key: 'payee', type: 'text', required: true, labelKey: 'forms.pcv.payee', labelEn: 'Payee', labelAr: 'المورد', maxLength: 200 },
        { key: 'purpose', type: 'longtext', required: true, labelKey: 'forms.pcv.purpose', labelEn: 'Purpose', labelAr: 'الوصف' },
      ],
    },
  },
];

/**
 * Where a card sits on a demo canvas: three per row, the rows alternating direction, the trigger
 * counting as the first card.
 */
const serpentine = (index: number): { x: number; y: number } => {
  const row = Math.floor(index / 3);
  const column = index % 3;
  const slot = row % 2 === 0 ? column : 2 - column;
  return { x: 40 + slot * 340, y: 40 + row * 200 };
};

/** The demo cycles, document types and their canvases. Idempotent, and marked as demo. */
export async function seedDemoConfiguration(pool: pg.Pool): Promise<void> {
  await withTransaction(pool, async (tx) => {
    for (const wf of DEFAULT_WORKFLOWS) {
      const r = await tx.query(
        `INSERT INTO workflows (code, name, terminal_state, is_demo) VALUES ($1, $2, $3, true)
         ON CONFLICT (code) DO UPDATE SET name = $2, terminal_state = $3, is_demo = true RETURNING id`,
        [wf.code, wf.name, wf.terminalState],
      );
      const wfId = r.rows[0].id;
      for (const s of wf.steps) {
        await tx.query(
          `INSERT INTO workflow_steps (workflow_id, step_no, role_code, resolver, action_kind, return_to, requires_signature) VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (workflow_id, step_no) DO UPDATE SET role_code = $3, resolver = $4, action_kind = $5, return_to = $6, requires_signature = $7`,
          [wfId, s.stepNo, s.roleCode, s.resolver, s.actionKind, s.returnTo, s.requiresSignature],
        );
      }
    }
    for (const t of DEMO_TYPES) {
      await tx.query(
        `INSERT INTO document_types (code, name_en, name_ar, numbering_prefix, workflow_id, creator_roles, form_schema, is_demo)
         VALUES ($1, $2, $3, $1, (SELECT id FROM workflows WHERE code = $4), $5, $6, true)
         ON CONFLICT (code) DO NOTHING`,
        [t.code, t.nameEn, t.nameAr, t.workflow, t.creatorRoles, JSON.stringify(t.schema)],
      );
    }
    // Every cycle and type starts with its canvas: the same picture the migration gives existing
    // deployments, so a fresh install and an upgraded one look identical.
    const cyclesWithoutCanvas = await tx.query(
      `SELECT w.id FROM workflows w WHERE NOT EXISTS (SELECT 1 FROM cycle_nodes n WHERE n.workflow_id = w.id)`,
    );
    for (const row of cyclesWithoutCanvas.rows) {
      const wfId = row.id as string;
      const trigger = await tx.query(
        `INSERT INTO cycle_nodes (workflow_id, kind, label, icon, pos_x, pos_y, owner_kind) VALUES ($1, 'trigger', 'canvas.triggerLabel', 'send', 40, 40, 'none') RETURNING id`,
        [wfId],
      );
      const steps = await tx.query('SELECT step_no, role_code FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no', [wfId]);
      let previous = trigger.rows[0].id as string;
      for (const step of steps.rows) {
        const node = await tx.query(
          `INSERT INTO cycle_nodes (workflow_id, kind, label, icon, pos_x, pos_y, owner_kind, owner_role, step_no)
           VALUES ($1, 'approval', $2, 'check', $3, $4, 'role', $2, $5) RETURNING id`,
          [wfId, step.role_code, serpentine(step.step_no as number).x, serpentine(step.step_no as number).y, step.step_no],
        );
        await tx.query('INSERT INTO cycle_edges (workflow_id, from_node, to_node) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [wfId, previous, node.rows[0].id]);
        previous = node.rows[0].id as string;
      }
    }
    const typesWithoutCanvas = await tx.query(
      `SELECT t.id, t.form_schema, t.workflow_id, t.min_attachments FROM document_types t WHERE NOT EXISTS (SELECT 1 FROM type_nodes n WHERE n.doc_type_id = t.id)`,
    );
    for (const row of typesWithoutCanvas.rows) {
      const typeId = row.id as string;
      const group = await tx.query(
        `INSERT INTO type_nodes (doc_type_id, kind, label, icon, pos_x, pos_y, config) VALUES ($1, 'field_group', 'canvas.fieldsLabel', 'list', 60, 140, $2) RETURNING id`,
        [typeId, JSON.stringify({ formSchema: row.form_schema })],
      );
      const attach = await tx.query(
        `INSERT INTO type_nodes (doc_type_id, kind, label, icon, pos_x, pos_y, config) VALUES ($1, 'attachment', 'canvas.attachmentsLabel', 'paperclip', 380, 140, $2) RETURNING id`,
        [typeId, JSON.stringify({ minAttachments: row.min_attachments })],
      );
      const link = await tx.query(
        `INSERT INTO type_nodes (doc_type_id, kind, label, icon, pos_x, pos_y, config) VALUES ($1, 'cycle_link', 'canvas.cycleLabel', 'git-branch', 700, 140, $2) RETURNING id`,
        [typeId, JSON.stringify({ workflowId: row.workflow_id })],
      );
      await tx.query('INSERT INTO type_edges (doc_type_id, from_node, to_node) VALUES ($1,$2,$3), ($1,$4,$5) ON CONFLICT DO NOTHING', [typeId, group.rows[0].id, attach.rows[0].id, attach.rows[0].id, link.rows[0].id]);
    }
    // Every type shows a status list from the first run; the CFO or GM renames and reorders it later.
    const types = await tx.query(
      `SELECT t.id, array_agg(ws.step_no ORDER BY ws.step_no) AS step_nos
       FROM document_types t JOIN workflow_steps ws ON ws.workflow_id = t.workflow_id
       GROUP BY t.id`,
    );
    for (const row of types.rows) {
      const have = await tx.query('SELECT 1 FROM document_type_statuses WHERE doc_type_id = $1 LIMIT 1', [row.id]);
      if (have.rows.length > 0) continue;
      for (const entry of labelStatuses(defaultStatuses((row.step_nos as number[]).map((stepNo) => ({ stepNo }))), [])) {
        // Seeded with words, not with a number: a status named "Stage 2" tells a reader nothing, and an
        // admin who never renames it would print that on the sheet for the life of the install.
        await tx.query('INSERT INTO document_type_statuses (doc_type_id, code, kind, step_no, seq, name_en, name_ar) VALUES ($1, $2, $3, $4, $5, $6, $7)', [
          row.id,
          entry.code,
          entry.kind,
          entry.stepNo,
          entry.seq,
          seededStatusName(entry.code, 'en'),
          seededStatusName(entry.code, 'ar'),
        ]);
      }
    }
  });
}
