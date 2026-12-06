import { describe, expect, it } from 'vitest';
import { BoundedQueue } from '../../src/infrastructure/jobs/bounded-queue.js';

function gate() {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => { open = resolve; });
  return { promise, open };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('BoundedQueue', () => {
  it('runs at most the configured number of jobs at once', async () => {
    const q = new BoundedQueue(2, 10);
    const gates = [gate(), gate(), gate()];
    let active = 0;
    let peak = 0;
    for (const g of gates) {
      q.enqueue(async () => {
        active += 1;
        peak = Math.max(peak, active);
        await g.promise;
        active -= 1;
      });
    }
    await flush();
    expect(q.size).toEqual({ running: 2, waiting: 1 });
    gates[0]!.open();
    await flush();
    expect(q.size).toEqual({ running: 2, waiting: 0 });
    gates[1]!.open();
    gates[2]!.open();
    await flush();
    expect(peak).toBe(2);
    expect(q.size).toEqual({ running: 0, waiting: 0 });
  });

  it('refuses jobs once the backlog is full and never runs them', async () => {
    const q = new BoundedQueue(1, 1);
    const hold = gate();
    let ran = 0;
    expect(q.enqueue(() => hold.promise)).toBe(true);
    expect(q.enqueue(async () => { ran += 1; })).toBe(true);
    expect(q.enqueue(async () => { ran += 1; })).toBe(false);
    hold.open();
    await flush();
    await flush();
    expect(ran).toBe(1);
  });

  it('reports a failed job and keeps running the rest', async () => {
    const errors: unknown[] = [];
    const q = new BoundedQueue(1, 5, (e) => errors.push(e));
    let second = false;
    q.enqueue(async () => { throw new Error('boom'); });
    q.enqueue(async () => { second = true; });
    await flush();
    await flush();
    expect(errors).toHaveLength(1);
    expect(second).toBe(true);
  });

  it('rejects invalid limits', () => {
    expect(() => new BoundedQueue(0, 1)).toThrow();
    expect(() => new BoundedQueue(1, -1)).toThrow();
    expect(() => new BoundedQueue(1.5, 1)).toThrow();
  });
});
