import { DocumentStatus } from '../../domain/document-state.js';
import type { AutomationVia } from '../../domain/automation-policy.js';
import type { Principal } from '../../domain/authorization.js';
import type { AutomationContext } from '../../domain/automation-condition.js';
import type { EventRow, RunRow, StepRow } from '../../infrastructure/repositories/automation-repository.js';
import { StepFailure, refusal, type NodeResult } from '../automation-engine-core.js';
import { AutomationRunner } from './automation-runner.js';

/**
 * The approve box: it approves the paper of the run and says so. Its words are fixed, because the
 * sentence a person reads on an approval should not depend on who built the board; its only setting is
 * the person who executes the paper afterwards, and naming nobody leaves the box as the message alone.
 */
const APPROVED = (name: string) => ({
  subjectEn: 'Approved',
  bodyEn: `Approved — "${name}" has been approved.`,
  subjectAr: 'مبروك',
  bodyAr: `مبروك، تمت الموافقة على الورقة «${name}» بنجاح.`,
});

const YOURS_TO_EXECUTE = (name: string) => ({
  subjectEn: 'A paper to execute',
  bodyEn: `"${name}" has been approved and is yours to execute. Open it to see its documents and its approvals.`,
  subjectAr: 'ورقة لتنفيذها',
  bodyAr: `تمت الموافقة على «${name}» وهي لك لتنفيذها. افتحها لترى مستنداتها وموافقاتها.`,
});

export const __AutomationRunner_approvePaper: AutomationRunner['approvePaper'] = async function(this: AutomationRunner, args: {
    run: RunRow;
    principal: Principal;
    step: StepRow;
    context: AutomationContext;
    event: EventRow;
  }, config: { executorUserId?: string | null | undefined }): Promise<NodeResult> {
    const doc = await this.paperFor({ ref: 'run_paper' }, args);
    if (doc.status !== DocumentStatus.InReview || doc.currentStep === null) {
      throw new StepFailure('paper_not_decidable', false, `the paper is ${doc.status}, so there is no stage to approve`);
    }
    const via: AutomationVia = { workflowId: args.run.workflowId, runId: args.run.id, stepId: args.step.id };
    try {
      await this.deps.lifecycle.approve(args.principal, doc.id, doc.version, null, via);
    } catch (err) {
      throw refusal(err, 'paper_not_decidable');
    }
    const name = String(doc.number ?? doc.summary ?? '');
    const owner = APPROVED(name);
    const rows = [{ userId: doc.creatorId, documentId: doc.id, event: 'automation_approved', payload: { ...owner, paperNumber: doc.number, paperSummary: doc.summary } }];
    if (config.executorUserId && config.executorUserId !== doc.creatorId) {
      const executor = YOURS_TO_EXECUTE(name);
      rows.push({ userId: config.executorUserId, documentId: doc.id, event: 'automation_execute', payload: { ...executor, paperNumber: doc.number, paperSummary: doc.summary } });
    }
    await this.deps.notifications.insertMany(this.pool, rows);
    return { kind: 'continue', output: { paperId: doc.id, approved: true, executorUserId: config.executorUserId ?? null } };
  };
