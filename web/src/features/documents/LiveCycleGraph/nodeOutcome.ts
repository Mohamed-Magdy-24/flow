import type { CycleGraphNode, DocumentDetail } from '../../../shared/api/types';

/**
 * His part 4: what happened inside a node, in his three words. A node is running while it holds the
 * paper, done once it decided, and not executed when the paper never reached it. The rest of the
 * result — who received it, what they sent back, and how many said yes or no — is read from the
 * paper's own decided steps, so nothing here is invented.
 */
export type NodeRunState = 'running' | 'done' | 'not_executed';

export interface NodeOutcome {
  state: NodeRunState;
  /** The state word as an i18n key: Running, Done, Not executed. */
  stateKey: string;
  received: string[];
  decision: string | null;
  sent: string | null;
  yes: number;
  no: number;
  /** When the paper reached this stage, for the live timer; only while it runs. */
  since: string | null;
  doneAt: string | null;
}

export function nodeOutcome(doc: DocumentDetail, node: CycleGraphNode): NodeOutcome {
  const state: NodeRunState =
    node.state === 'current' ? 'running' : node.state === 'completed' ? 'done' : 'not_executed';
  const rows = node.stepNo === null ? [] : doc.steps.filter((step) => step.step_no === node.stepNo);
  const decided = rows.filter((step) => step.decision !== null);
  const yes = decided.filter((step) => step.decision === 'approved').length;
  const last = decided[decided.length - 1] ?? null;
  const received = state === 'running' ? holdersOf(doc, node) : namesOf(decided);
  return {
    state,
    stateKey: `canvas.nodeState.${state}`,
    received: received.length > 0 ? received : node.ownerName ? [node.ownerName] : [],
    decision: state === 'running' ? null : last?.decision ?? null,
    sent: state === 'running' ? doc.waitingReason?.reason ?? null : last?.comment ?? null,
    yes,
    no: decided.length - yes,
    since: state === 'running' ? startedAt(doc, node) : null,
    doneAt: state === 'done' ? last?.decided_at ?? null : null,
  };
}

/** Who holds the paper at this stage now. The blocker is the server's word for it; the holders are the fallback. */
function holdersOf(doc: DocumentDetail, node: CycleGraphNode): string[] {
  if (doc.blocker && doc.blocker.stage === node.stepNo) return doc.blocker.holders.map((holder) => holder.name);
  return doc.pendingHolders.map((holder) => holder.name);
}

function namesOf(decided: DocumentDetail['steps']): string[] {
  const names = decided.map((step) => step.assignee_name ?? step.on_behalf_name).filter((name): name is string => Boolean(name));
  return [...new Set(names)];
}

function startedAt(doc: DocumentDetail, node: CycleGraphNode): string | null {
  if (doc.blocker && doc.blocker.stage === node.stepNo && doc.blocker.since) return doc.blocker.since;
  if (doc.where && doc.where.step === node.stepNo && doc.where.since) return doc.where.since;
  return null;
}
