import { DocumentStatus } from './document-state.js';
/**
 * A paper's progress and who is blocking it, in pure form (suggestions #19/#20/#23).
 * The detail read, the stage-owner notice and both clients read the same numbers,
 * so "stage 2 of 5, 3 days left, blocked by X" cannot disagree between surfaces.
 */

export interface PaperProgress {
  /** Stage the paper stands at (1-based); total when finished, 0 before review. */
  stage: number;
  total: number;
  /** 0..100, stages completed share; a finished paper is 100. */
  percent: number;
  /** Whole days to the current deadline; negative once overdue, null with no deadline. */
  daysLeft: number | null;
  overdue: boolean;
}

const MS_PER_DAY = 86_400_000;

/** Whole days left: any part of a remaining day counts, any part of an overdue day counts against. */
export function daysLeft(dueAt: Date, now: Date): number {
  const diff = dueAt.getTime() - now.getTime();
  return diff >= 0 ? Math.ceil(diff / MS_PER_DAY) : Math.floor(diff / MS_PER_DAY);
}

export function paperProgress(input: {
  status: string;
  currentStep: number | null;
  totalSteps: number;
  deadlineDueAt: Date | null;
  now: Date;
}): PaperProgress {
  const total = Math.max(0, input.totalSteps);
  const finished = input.status === DocumentStatus.Approved || input.status === DocumentStatus.Paid;
  const stage = finished ? total : input.status === DocumentStatus.InReview && input.currentStep !== null
    ? Math.min(Math.max(input.currentStep, 0), total)
    : 0;
  // Percent counts stages already cleared: standing at stage x of y means x-1 are done.
  const cleared = finished ? total : Math.max(0, stage - 1);
  return {
    stage,
    total,
    percent: total > 0 ? Math.round((cleared / total) * 100) : finished ? 100 : 0,
    daysLeft: input.deadlineDueAt ? daysLeft(input.deadlineDueAt, input.now) : null,
    overdue: input.deadlineDueAt ? input.deadlineDueAt.getTime() < input.now.getTime() : false,
  };
}

/** The summary a stage owner is told, trimmed so a notice stays one readable line. */
export function noticeSummary(summary: string | null | undefined, max = 140): string {
  if (max < 1) return '';
  const clean = (summary ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  let cut = clean.slice(0, max - 1).trimEnd();
  // Never split a surrogate pair: half an emoji in the payload is a broken
  // character on both clients, so the dangling half goes with the rest.
  const last = cut.charCodeAt(cut.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) cut = cut.slice(0, -1).trimEnd();
  return `${cut}…`;
}

/**
 * Payload of the `awaiting_action` notice to the stage owner (#23): which paper,
 * what it is about, and where it stands — not just that something waits. The
 * caller merges its extras (dueAt) over this; amount is deliberately left out,
 * since field visibility rules may hide it from this holder.
 */
export function stageNoticePayload(input: {
  typeCode: string;
  step: number;
  totalSteps: number;
  number: string | null;
  summary: string | null | undefined;
}): { typeCode: string; step: number; totalSteps: number; number: string; summary: string } {
  return {
    typeCode: input.typeCode,
    step: input.step,
    totalSteps: input.totalSteps,
    number: input.number ?? '',
    summary: noticeSummary(input.summary),
  };
}
