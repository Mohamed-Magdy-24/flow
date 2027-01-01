import type { Principal } from '../authorization.js';
import type { PaperFacts } from '../rules/condition.js';
import { evaluateRules } from '../rules/evaluate.js';
import { forbidden, type AppError } from '../../shared/errors.js';
import { capabilityDecision } from './capability-catalog.js';
import type { CapabilityKey } from './capability-catalog.js';

export function stageDecision(
  p: Principal,
  key: string,
  stepId: string,
  paper: { siteId: string; documentTypeId: string; id: string; departmentId: string | null; status: string; creatorId: string; amount: number | null; stepNo: number | null },
): ReturnType<typeof evaluateRules> {
  return evaluateRules(
    p,
    {
      action: key,
      resource: { stepId, siteId: paper.siteId, documentTypeId: paper.documentTypeId, paperId: paper.id },
      paper,
      now: new Date().toISOString(),
    },
    p.rules,
  );
}

export function canOnStage(
  p: Principal,
  key: string,
  stepId: string,
  paper: { siteId: string; documentTypeId: string; id: string; departmentId: string | null; status: string; creatorId: string; amount: number | null; stepNo: number | null },
): boolean {
  // The stage is what the action is on, but the paper has to travel with the question: a rule about
  // a document type, or a condition on the amount, can only decide if the request carries them.
  const decision = evaluateRules(
    p,
    {
      action: key,
      resource: { stepId, siteId: paper.siteId, documentTypeId: paper.documentTypeId, paperId: paper.id },
      paper,
      now: new Date().toISOString(),
    },
    p.rules,
  );
  // The deciding rule has to be about this stage or something narrower than the action in general:
  // an allow for the action alone is not a grant on any stage.
  return decision.allowed && (decision.decidedBy?.resource.kind === 'step' || decision.decidedBy?.resource.kind === 'documentType' || decision.decidedBy?.resource.kind === 'paper');
}

export function capabilityRefusal(p: Principal, key: string, message: string, siteId?: string, paper?: PaperFacts | null): AppError {
  const decision = capabilityDecision(p, key, siteId, undefined, paper);
  return forbidden(message, decision.decidedBy?.code, decision.reason);
}

export const ACTION_CAPABILITY: { readonly [action: string]: CapabilityKey } = {
  pay: 'documents.pay', purchase: 'documents.purchase', cancel: 'documents.cancel', viewAudit: 'admin.audit',
  dashboards: 'reports.dashboards', manageSites: 'admin.factories', manageUserRoles: 'admin.userRoles',
  manageDocuments: 'admin.documentTypes', manageAccess: 'admin.access', manageDelegations: 'admin.delegations', budgets: 'admin.budgets',
  monitoring: 'reports.monitoring', monitoringDepartment: 'reports.monitoring.department', rulesView: 'access.rules.view', rulesManage: 'access.rules.manage', configTransfer: 'admin.configTransfer', tracking: 'tracking.view', trackingPaper: 'tracking.paper', archive: 'archive.view', archiveUpload: 'archive.upload', archiveDelete: 'archive.delete', archiveCrossSearch: 'archive.crossSearch', archiveManage: 'archive.manage',
  etaSettings: 'admin.eta', etaInvoice: 'documents.etaInvoice', etaSubmit: 'documents.etaSubmit',
};
