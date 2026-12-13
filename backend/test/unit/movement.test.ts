import { describe, expect, it } from 'vitest';
import { assertCanReceive, assertCanSend, cleanMovementNote } from '../../src/domain/movement.js';

const open = { id: 'm1', toSiteId: 'site-2' };

describe('paper movement between factories', () => {
  it('lets a paper leave for another factory when nothing is open', () => {
    expect(() => assertCanSend(null, 'site-1', 'site-2')).not.toThrow();
  });

  it('refuses sending the paper to the factory it is already at', () => {
    expect(() => assertCanSend(null, 'site-1', 'site-1')).toThrow(/already at that factory/);
  });

  it('refuses a second send while the first paper is still on its way', () => {
    expect(() => assertCanSend(open, 'site-1', 'site-3')).toThrow(/already on its way/);
  });

  it('calls a paper on its way "on its way", not already at the factory it is heading for', () => {
    expect(() => assertCanSend(open, 'site-1', 'site-2')).toThrow(/already on its way/);
  });

  it('only the open movement can be received, and only once', () => {
    expect(() => assertCanReceive(null, 'm1')).toThrow(/No paper is on its way/);
    expect(() => assertCanReceive(open, 'm2')).toThrow(/already closed/);
    expect(() => assertCanReceive(open, 'm1')).not.toThrow();
  });

  it('keeps a note only when there is something in it', () => {
    expect(cleanMovementNote('  with the invoice  ')).toBe('with the invoice');
    expect(cleanMovementNote('   ')).toBeNull();
    expect(cleanMovementNote(undefined)).toBeNull();
  });
});
