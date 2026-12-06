import { describe, expect, it } from 'vitest';
import { ConcurrencySlots } from '../../src/infrastructure/jobs/concurrency-slots.js';
import { tooBusy } from '../../src/shared/errors.js';

describe('ConcurrencySlots', () => {
  it('refuses a slot once every slot is taken and frees it on release', () => {
    const slots = new ConcurrencySlots(2);
    const a = slots.tryAcquire();
    const b = slots.tryAcquire();
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(slots.tryAcquire()).toBeNull();
    expect(slots.inUse).toBe(2);
    a!();
    expect(slots.inUse).toBe(1);
    expect(slots.tryAcquire()).not.toBeNull();
  });

  it('counts a double release only once', () => {
    const slots = new ConcurrencySlots(1);
    const release = slots.tryAcquire()!;
    release();
    release();
    expect(slots.inUse).toBe(0);
    expect(slots.tryAcquire()).not.toBeNull();
    expect(slots.tryAcquire()).toBeNull();
  });

  it('rejects an invalid limit', () => {
    expect(() => new ConcurrencySlots(0)).toThrow();
  });
});

describe('tooBusy', () => {
  it('maps to HTTP 429', () => {
    expect(tooBusy('wait').httpStatus).toBe(429);
    expect(tooBusy('wait').code).toBe('too_busy');
  });
});
