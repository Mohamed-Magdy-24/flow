/**
 * A counter of slots for work that must be refused, not queued, when all slots are taken
 * (for example a zip import that holds a large upload in memory). Each acquired slot must be
 * released exactly once; a second release is ignored.
 */
export class ConcurrencySlots {
  private used = 0;

  constructor(private readonly limit: number) {
    if (!Number.isInteger(limit) || limit < 1) throw new Error('limit must be a whole number of 1 or more');
  }

  /** Takes a slot and returns its release function, or null when every slot is in use. */
  tryAcquire(): (() => void) | null {
    if (this.used >= this.limit) return null;
    this.used += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.used -= 1;
    };
  }

  get inUse(): number {
    return this.used;
  }
}
