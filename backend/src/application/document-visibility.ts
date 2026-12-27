import type pg from 'pg';
import { canActOnStep, canRelay, canView, deniedSiteIds, type Principal, type StepContext } from '../domain/authorization.js';
import type { DocumentRepository, DocumentRow } from '../infrastructure/repositories/document-repository.js';

/**
 * One rule for "this user may open this document" (spec 2.3):
 * role scope covers it, they hold the current step, or they relay returns for it.
 */
export async function canOpenDocument(
  db: pg.Pool | pg.PoolClient,
  docs: DocumentRepository,
  p: Principal,
  doc: DocumentRow,
): Promise<boolean> {
  if (canView(p, doc)) return true;
  // A share, a stage or a relay never reopens a factory a deny closes.
  if (doc.creatorId !== p.id && deniedSiteIds(p).includes(doc.siteId)) return false;
  if ((await db.query('SELECT 1 FROM document_shares WHERE document_id = $1 AND user_id = $2', [doc.id, p.id])).rows.length) return true;
  if (doc.status === 'RETURNED_TO_ADMIN' && canRelay(p, doc.siteId)) return true;
  if (doc.status !== 'IN_REVIEW') return false;
  const wf = await docs.loadWorkflow(db, doc.workflowId);
  const step = wf.steps.find((s) => s.stepNo === doc.currentStep);
  if (!step) return false;
  const ctx: StepContext = {
    creatorId: doc.creatorId,
    siteId: doc.siteId,
    departmentManagerId: await docs.departmentManagerId(db, doc.departmentId),
    priorApproverIds: await docs.priorApproverIds(db, doc.id, doc.revision),
    paper: {
      id: doc.id,
      documentTypeId: doc.docTypeId,
      departmentId: doc.departmentId,
      status: doc.status,
      amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount),
      stepNo: doc.currentStep ?? null,
    },
  };
  return canActOnStep(p, step, ctx);
}
