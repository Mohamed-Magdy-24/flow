import type pg from 'pg';
import { ALL_ROLES, ROLE, ROLE_NAMES } from '../../domain/roles.js';
import { DEFAULT_WORKFLOWS } from '../../domain/workflow.js';
import type { FormSchema } from '../../domain/form-schema.js';
import { hashPassword } from '../security/password.js';
import { withTransaction } from './pool.js';

interface TypeSeed {
  code: string;
  nameEn: string;
  nameAr: string;
  workflow: string;
  creatorRoles: string[];
  schema: FormSchema;
}

const TYPES: TypeSeed[] = [
  {
    code: 'PR',
    nameEn: 'Purchase Requisition',
    nameAr: 'طلب شراء',
    workflow: 'PR_2',
    creatorRoles: [ROLE.STANDARD_USER],
    schema: {
      amountRequired: false,
      fields: [
        { key: 'description', type: 'longtext', required: true, labelKey: 'forms.pr.description' },
        { key: 'requiredBy', type: 'date', required: true, labelKey: 'forms.pr.requiredBy' },
        { key: 'justification', type: 'longtext', required: false, labelKey: 'forms.pr.justification' },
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
        { key: 'payee', type: 'text', required: true, labelKey: 'forms.cdv.payee', maxLength: 200 },
        { key: 'paymentMethod', type: 'select', required: true, labelKey: 'forms.cdv.paymentMethod', options: ['cash', 'cheque', 'transfer'] },
        { key: 'purpose', type: 'longtext', required: true, labelKey: 'forms.cdv.purpose' },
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
        { key: 'payee', type: 'text', required: true, labelKey: 'forms.pcv.payee', maxLength: 200 },
        { key: 'purpose', type: 'longtext', required: true, labelKey: 'forms.pcv.purpose' },
      ],
    },
  },
];

/** Idempotent reference data: roles, default workflows, document types (spec 12.4). */
export async function seedReference(pool: pg.Pool): Promise<void> {
  await withTransaction(pool, async (tx) => {
    for (const code of ALL_ROLES) {
      await tx.query(
        'INSERT INTO roles (code, name_en, name_ar) VALUES ($1, $2, $3) ON CONFLICT (code) DO UPDATE SET name_en = $2, name_ar = $3',
        [code, ROLE_NAMES[code].en, ROLE_NAMES[code].ar],
      );
    }
    for (const wf of DEFAULT_WORKFLOWS) {
      const r = await tx.query(
        `INSERT INTO workflows (code, name, terminal_state) VALUES ($1, $2, $3)
         ON CONFLICT (code) DO UPDATE SET name = $2, terminal_state = $3 RETURNING id`,
        [wf.code, wf.name, wf.terminalState],
      );
      const wfId = r.rows[0].id;
      for (const s of wf.steps) {
        await tx.query(
          `INSERT INTO workflow_steps (workflow_id, step_no, role_code, resolver, action_kind) VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (workflow_id, step_no) DO UPDATE SET role_code = $3, resolver = $4, action_kind = $5`,
          [wfId, s.stepNo, s.roleCode, s.resolver, s.actionKind],
        );
      }
    }
    for (const t of TYPES) {
      await tx.query(
        `INSERT INTO document_types (code, name_en, name_ar, numbering_prefix, workflow_id, creator_roles, form_schema)
         VALUES ($1, $2, $3, $1, (SELECT id FROM workflows WHERE code = $4), $5, $6)
         ON CONFLICT (code) DO UPDATE SET name_en = $2, name_ar = $3, workflow_id = (SELECT id FROM workflows WHERE code = $4),
           creator_roles = $5, form_schema = $6`,
        [t.code, t.nameEn, t.nameAr, t.workflow, t.creatorRoles, JSON.stringify(t.schema)],
      );
    }
  });
}

export interface BootstrapInput {
  email: string;
  password: string;
  fullName: string;
}

/** Placeholder factories and the CFO bootstrap account (spec 12.4). Safe to run repeatedly. */
export async function seedBootstrap(pool: pg.Pool, input: BootstrapInput): Promise<void> {
  const passwordHash = await hashPassword(input.password);
  await withTransaction(pool, async (tx) => {
    await tx.query(
      `INSERT INTO sites (code, name_en, name_ar) VALUES ('F1', 'Factory 1', 'المصنع الأول'), ('F2', 'Factory 2', 'المصنع الثاني')
       ON CONFLICT (code) DO NOTHING`,
    );
    await tx.query(
      `INSERT INTO users (email, full_name, password_hash) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING`,
      [input.email, input.fullName, passwordHash],
    );
    await tx.query(
      `INSERT INTO user_roles (user_id, role_id)
       SELECT u.id, r.id FROM users u, roles r WHERE u.email = $1 AND r.code IN ('cfo', 'standard_user')
       ON CONFLICT DO NOTHING`,
      [input.email],
    );
    await tx.query(
      `INSERT INTO user_sites (user_id, site_id, is_default)
       SELECT u.id, s.id, s.code = 'F1' FROM users u, sites s WHERE u.email = $1 ON CONFLICT DO NOTHING`,
      [input.email],
    );
  });
}
