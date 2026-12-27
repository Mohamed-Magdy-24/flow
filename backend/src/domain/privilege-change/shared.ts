import type { Classification, DiffDirection, DiffEntry, MakerContext } from './types.js';

/** Accumulates diff entries and folds them into one classification. */
export class DiffBuilder {
  readonly entries: DiffEntry[] = [];
  selfBenefit = false;
  lockoutRisk = false;
  readonly beneficiaryUserIds = new Set<string>();

  add(path: string, before: unknown, after: unknown, direction: DiffDirection, reason: string): void {
    this.entries.push({ path, before, after, direction, reason });
  }

  /** Set membership diff: additions expand, removals restrict. */
  sets(path: string, before: readonly string[], after: readonly string[], reason: string): void {
    const b = new Set(before);
    const a = new Set(after);
    const added = [...a].filter((x) => !b.has(x)).sort();
    const removed = [...b].filter((x) => !a.has(x)).sort();
    if (added.length) this.add(path, [...b].sort(), [...a].sort(), 'expansion', `${reason}:added:${added.join(',')}`);
    if (removed.length) this.add(path, [...b].sort(), [...a].sort(), 'restrictive', `${reason}:removed:${removed.join(',')}`);
  }

  /** A boolean flag that widens access when it turns on. */
  wideningFlag(path: string, before: boolean, after: boolean, reason: string): void {
    if (before === after) return;
    this.add(path, before, after, after ? 'expansion' : 'restrictive', `${reason}:${after ? 'on' : 'off'}`);
  }

  /** A boolean flag that narrows access when it turns on (a guard being raised). */
  guardFlag(path: string, before: boolean, after: boolean, reason: string): void {
    if (before === after) return;
    this.add(path, before, after, after ? 'restrictive' : 'expansion', `${reason}:${after ? 'on' : 'off'}`);
  }

  finish(maker: MakerContext): Classification {
    if (
      maker.checkersBefore !== undefined &&
      maker.checkersAfter !== undefined &&
      maker.checkersBefore > 0 &&
      maker.checkersAfter <= 0
    ) {
      this.lockoutRisk = true;
      this.add('checkers', maker.checkersBefore, maker.checkersAfter, 'unknown', 'lockout:last-checker-removed');
    }
    const has = (d: DiffDirection) => this.entries.some((e) => e.direction === d);
    const classification = has('unknown')
      ? 'unclassifiable'
      : has('expansion')
        ? 'expansion'
        : has('restrictive')
          ? 'restrictive'
          : 'neutral';
    const reasons = [...new Set(this.entries.map((e) => e.reason))];
    if (this.selfBenefit) reasons.push('self-benefit');
    if (this.lockoutRisk && !reasons.some((r) => r.startsWith('lockout'))) reasons.push('lockout:risk');
    return {
      decision: classification === 'expansion' || classification === 'unclassifiable' || this.lockoutRisk ? 'pending' : 'immediate',
      classification,
      reasons,
      diff: this.entries,
      selfBenefit: this.selfBenefit,
      beneficiaryUserIds: [...this.beneficiaryUserIds],
      lockoutRisk: this.lockoutRisk,
    };
  }
}

export const sameJson = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Expiry movement for one grant. For an allow, living longer expands; for a deny, living
 * longer restricts. Returns null when the expiry did not move.
 */
export function expiryDirection(
  effect: 'allow' | 'deny',
  before: string | null,
  after: string | null,
): DiffDirection | null {
  if (before === after) return null;
  const longer = after === null || (before !== null && Date.parse(after) > Date.parse(before));
  const unparsable = (before !== null && Number.isNaN(Date.parse(before))) || (after !== null && Number.isNaN(Date.parse(after)));
  if (unparsable) return 'unknown';
  if (effect === 'allow') return longer ? 'expansion' : 'restrictive';
  return longer ? 'restrictive' : 'expansion';
}
