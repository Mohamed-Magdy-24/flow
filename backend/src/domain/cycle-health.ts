/**
 * Per-cycle health (#46), computed only from real papers and decisions.
 *
 * Score (0–100, null when nothing has been decided yet — no evidence, no
 * invented number): start at 100, lose up to 40 for the share of decisions
 * that were returns, up to 30 for average stage time beyond the 24h reminder
 * threshold (full loss at 96h), and up to 20 for the oldest paper still
 * waiting beyond the 48h escalation threshold (full loss at 240h). The basis
 * counts travel with the score so the number can always be explained.
 */
export interface CycleStageHealthInput {
  readonly stepNo: number;
  readonly roleCode: string | null;
  readonly assigneeName: string | null;
  readonly decided: number;
  readonly returned: number;
  readonly avgHours: number | null;
  readonly pending: number;
  readonly oldestPendingHours: number | null;
}

export interface CycleHealthInput {
  readonly submitted: number;
  readonly returnedPapers: number;
  readonly pending: number;
  readonly stages: readonly CycleStageHealthInput[];
}

export interface CycleHealth {
  readonly score: number | null;
  readonly returnRate: { submitted: number; returned: number; rate: number | null };
  readonly avgStageHours: number | null;
  readonly decided: number;
  readonly blockingStage: {
    stepNo: number;
    roleCode: string | null;
    assigneeName: string | null;
    pending: number;
    oldestPendingHours: number | null;
  } | null;
}

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const round1 = (value: number): number => Math.round(value * 10) / 10;

export function cycleHealth(input: CycleHealthInput): CycleHealth {
  const decided = input.stages.reduce((sum, stage) => sum + stage.decided, 0);
  const returnedDecisions = input.stages.reduce((sum, stage) => sum + stage.returned, 0);
  const timed = input.stages.filter((stage) => stage.avgHours !== null && stage.decided > 0);
  const timedCount = timed.reduce((sum, stage) => sum + stage.decided, 0);
  const avgStageHours =
    timedCount === 0
      ? null
      : round1(timed.reduce((sum, stage) => sum + (stage.avgHours ?? 0) * stage.decided, 0) / timedCount);

  const waiting = input.stages.filter((stage) => stage.pending > 0);
  const blocking = waiting.length
    ? [...waiting].sort(
        (a, b) =>
          b.pending - a.pending ||
          (b.oldestPendingHours ?? 0) - (a.oldestPendingHours ?? 0) ||
          a.stepNo - b.stepNo,
      )[0]!
    : null;

  let score: number | null = null;
  if (decided > 0) {
    const returnPenalty = (returnedDecisions / decided) * 40;
    const speedPenalty = avgStageHours === null ? 0 : clamp(((avgStageHours - 24) / 72) * 30, 0, 30);
    const oldest = blocking?.oldestPendingHours ?? null;
    const blockingPenalty = oldest === null ? 0 : clamp(((oldest - 48) / 192) * 20, 0, 20);
    score = Math.round(clamp(100 - returnPenalty - speedPenalty - blockingPenalty, 0, 100));
  }

  return {
    score,
    returnRate: {
      submitted: input.submitted,
      returned: input.returnedPapers,
      rate: input.submitted === 0 ? null : round1((input.returnedPapers / input.submitted) * 100),
    },
    avgStageHours,
    decided,
    blockingStage: blocking
      ? {
          stepNo: blocking.stepNo,
          roleCode: blocking.roleCode,
          assigneeName: blocking.assigneeName,
          pending: blocking.pending,
          oldestPendingHours: blocking.oldestPendingHours === null ? null : round1(blocking.oldestPendingHours),
        }
      : null,
  };
}
