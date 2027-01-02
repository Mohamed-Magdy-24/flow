import type { Db } from '../../db/pool.js';
import { DocumentRepository } from './document-repository.js';
import { DOC_COLUMNS, mapDoc } from './transition-writes-and-rows.js';
import type { DocumentTypeRow } from './transition-writes-and-rows.js';

export const __DocumentRepository_insertDraft: DocumentRepository['insertDraft'] = async function(this: DocumentRepository, db: Db, p: {
      type: DocumentTypeRow;
      siteId: string;
      departmentId: string | null;
      creatorId: string;
      amount: string | null;
      currency: string | null;
      summary: string;
      payload: {[key: string]: unknown};
      /** Set when an automation raises the paper; the unique column makes one paper per step. */
      automationStepId?: string | undefined; isDemo?: boolean | undefined;
      custody?: boolean | undefined;
      custodyHolderId?: string | null | undefined;
    }) {
    const r = await db.query(
      `INSERT INTO documents (doc_type_id, workflow_id, site_id, department_id, creator_id, status, amount, currency, summary, payload, automation_step_id, is_demo, custody, custody_holder_id)
       VALUES ($1, $2, $3, $4, $5, 'DRAFT', $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING ${DOC_COLUMNS.replaceAll('d.', '')}`,
      [p.type.id, p.type.workflowId, p.siteId, p.departmentId, p.creatorId, p.amount, p.currency, p.summary, JSON.stringify(p.payload), p.automationStepId ?? null, p.isDemo ?? false, p.custody ?? false, p.custodyHolderId ?? null],
    );
    return mapDoc(r.rows[0]);
  };
