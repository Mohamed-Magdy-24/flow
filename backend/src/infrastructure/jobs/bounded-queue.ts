/**
 * A small in-process job queue with a fixed number of running jobs and a capped backlog.
 * Used for slow, CPU-heavy work (OCR, text extraction) that must not hold a request open
 * or let untrusted uploads run without a limit.
 *
 * A job that does not fit (running slots and backlog both full) is refused and never run,
 * so the caller decides what a refusal means. Failed jobs are reported to onError and do
 * not stop the queue.
 */
export class BoundedQueue {
  private running = 0;
  private readonly backlog: Array<() => Promise<void>> = [];

  constructor(
    private readonly concurrency: number,
    private readonly maxPending: number,
    private readonly onError: (err: unknown) => void = () => undefined,
  ) {
    if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error('concurrency must be a whole number of 1 or more');
    if (!Number.isInteger(maxPending) || maxPending < 0) throw new Error('maxPending must be a whole number of 0 or more');
  }

  /** Queues a job. Returns false when the backlog is full and the job was not accepted. */
  enqueue(job: () => Promise<void>): boolean {
    if (this.running < this.concurrency) {
      this.start(job);
      return true;
    }
    if (this.backlog.length >= this.maxPending) return false;
    this.backlog.push(job);
    return true;
  }

  /** Jobs running now and waiting in the backlog. */
  get size(): { running: number; waiting: number } {
    return { running: this.running, waiting: this.backlog.length };
  }

  private start(job: () => Promise<void>): void {
    this.running += 1;
    void job()
      .catch((err: unknown) => this.onError(err))
      .finally(() => {
        this.running -= 1;
        const next = this.backlog.shift();
        if (next) this.start(next);
      });
  }
}
