import { DocumentStatus } from '../domain/document-state.js';
import type pg from 'pg';
import { canActOnStep, canRelay, canView, deniedSiteIds, hasSiteAccess, type Principal, type StepContext } from '../domain/authorization.js';
import { EMPTY_STAGE_PERMISSIONS, stageMayEdit, stageMayView, type StagePermissions } from '../domain/stage-permissions.js';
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
  if (doc.status === DocumentStatus.ReturnedToAdmin && canRelay(p, doc.siteId)) return true;
  if (doc.status !== DocumentStatus.InReview) return false;
  const wf = await docs.loadWorkflow(db, doc.workflowId);
  const step = wf.steps.find((s) => s.stepNo === doc.currentStep);
  if (!step) return false;
  // Stage permission matrix (#41): a named viewer/editor may open the paper
  // while it stands at this stage, from a factory they can reach.
  if (stageMayView(p, step.stagePermissions ?? EMPTY_STAGE_PERMISSIONS) && hasSiteAccess(p, doc.siteId)) return true;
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

/**
 * May this account edit the paper's content through the current stage's
 * matrix (#41)? Edit implies view, never a decision, and somebody who already
 * approved this revision may not rewrite what they approved.
 */
export async function stageEditAllowed(
  db: pg.Pool | pg.PoolClient,
  docs: DocumentRepository,
  p: Principal,
  doc: DocumentRow,
  matrix: StagePermissions,
): Promise<boolean> {
  if (doc.status !== DocumentStatus.InReview || !stageMayEdit(p, matrix)) return false;
  if (deniedSiteIds(p).includes(doc.siteId) || !hasSiteAccess(p, doc.siteId)) return false;
  const prior = await docs.priorApproverIds(db, doc.id, doc.revision);
  return !prior.includes(p.id);
}
