/**
 * Per-paper forecast (#21), in pure form.
 *
 * The estimate is built only from how long decided stages of this same cycle
 * actually took (median hours per stage, so one paper that sat over a holiday
 * does not bend every forecast). The current stage contributes what is left
 * of its median after the time already waited; later stages contribute their
 * whole median. A stage with no history of its own falls back to the cycle's
 * overall median, and a cycle with no decided stage at all yields no
 * forecast — an invented date would be worse than none.
 */

export interface StageHistory {
  stepNo: number;
  /** Median hours from assignment to decision for this stage. */
  medianHours: number;
  samples: number;
}

export interface PaperForecast {
  /** When the paper is expected to clear its last stage. */
  estimatedAt: string;
  /** Hours from now until then, one decimal. */
  remainingHours: number;
  /** Decided stages the estimate rests on, across the whole cycle. */
  samples: number;
  /** Per remaining stage: the median used and how many decisions back it. */
  stages: { stepNo: number; medianHours: number; samples: number }[];
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function paperForecast(input: {
  now: Date;
  currentStep: number;
  totalSteps: number;
  /** Hours the paper has already waited at the current stage. */
  waitingHours: number;
  history: StageHistory[];
}): PaperForecast | null {
  const usable = input.history.filter((h) => h.samples > 0 && h.medianHours > 0);
  if (usable.length === 0 || input.currentStep < 1 || input.currentStep > input.totalSteps) return null;
  const samples = usable.reduce((a, h) => a + h.samples, 0);
  // The cycle-wide fallback: sample-weighted mean of the stage medians.
  const fallback = usable.reduce((a, h) => a + h.medianHours * h.samples, 0) / samples;
  const byStep = new Map(usable.map((h) => [h.stepNo, h]));

  const stages: PaperForecast['stages'] = [];
  let remaining = 0;
  for (let stepNo = input.currentStep; stepNo <= input.totalSteps; stepNo += 1) {
    const own = byStep.get(stepNo);
    const medianHours = own?.medianHours ?? fallback;
    stages.push({ stepNo, medianHours: round1(medianHours), samples: own?.samples ?? 0 });
    remaining += stepNo === input.currentStep
      ? Math.max(0, medianHours - Math.max(0, input.waitingHours))
      : medianHours;
  }
  return {
    estimatedAt: new Date(input.now.getTime() + remaining * 3_600_000).toISOString(),
    remainingHours: round1(remaining),
    samples,
    stages,
  };
}
