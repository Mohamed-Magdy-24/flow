import { describe, expect, it } from 'vitest';
import { amountInWords, amountWordsAr, amountWordsEn } from '../../src/domain/amount-words.js';
import { autobuildCycle } from '../../src/domain/cycle-autobuild.js';
import { advanceRecurringRun, nextRecurringRun } from '../../src/domain/recurring-paper.js';
import { NotificationRepository } from '../../src/infrastructure/repositories/notification-repository.js';
import type { Db } from '../../src/infrastructure/db/pool.js';

describe('amount in words (#52)', () => {
  it('reads English and Arabic tafqeet, with scales and fractions', () => {
    expect(amountWordsEn(0)).toBe('zero');
    expect(amountWordsEn(1250)).toBe('one thousand two hundred fifty');
    expect(amountWordsEn(1_000_000)).toBe('one million');
    expect(amountWordsAr(1250)).toBe('ألف ومائتان وخمسون');
    expect(amountWordsAr(2000)).toBe('ألفان');
    expect(amountWordsAr(5000)).toBe('خمسة آلاف');
    expect(amountWordsAr(21)).toBe('واحد وعشرون');
    expect(amountInWords('1250.50', 'EGP')).toEqual({
      en: 'one thousand two hundred fifty Egyptian pounds and fifty qirsh only',
      ar: 'فقط ألف ومائتان وخمسون جنيهاً مصرياً وخمسون قرشاً لا غير',
    });
  });
  it('never invents words for a malformed amount', () => {
    expect(amountInWords(null)).toBeNull();
    expect(amountInWords('abc')).toBeNull();
    expect(amountInWords(-5)).toBeNull();
  });
});

describe('autobuild (#2)', () => {
  it('builds a chained cycle from roles in order', () => {
    const canvas = autobuildCycle({ roles: ['dept_manager', 'cfo'] });
    expect(canvas.nodes.map((n) => n.kind)).toEqual(['trigger', 'approval', 'approval']);
    expect(canvas.edges).toEqual([
      { from: 'auto-trigger', to: 'auto-stage-1', branch: null },
      { from: 'auto-stage-1', to: 'auto-stage-2', branch: null },
    ]);
  });
  it('over the threshold adds a stage on the true side, false side skips it', () => {
    const canvas = autobuildCycle({ roles: ['dept_manager', 'cfo'], threshold: 10000, thresholdRole: 'gm' });
    const first = canvas.nodes.find((n) => n.id === 'auto-stage-1')!;
    expect(first.condition).toEqual({ field: 'amount', op: 'gt', value: '10000' });
    expect(canvas.edges).toContainEqual({ from: 'auto-stage-1', to: 'auto-stage-threshold', branch: 'true' });
    expect(canvas.edges).toContainEqual({ from: 'auto-stage-1', to: 'auto-stage-2', branch: 'false' });
    expect(canvas.edges).toContainEqual({ from: 'auto-stage-threshold', to: 'auto-stage-2', branch: null });
  });
  it('one role plus threshold still connects both condition sides', () => {
    const canvas = autobuildCycle({ roles: ['cfo'], threshold: 5, thresholdRole: 'gm' });
    const sides = canvas.edges.filter((e) => e.from === 'auto-stage-1').map((e) => e.branch).sort();
    expect(sides).toEqual(['false', 'true']);
  });
  it('refuses an empty role list', () => {
    expect(() => autobuildCycle({ roles: [] })).toThrow();
  });
});

describe('recurring papers (#54)', () => {
  it('monthly clamps to the last day of a short month', () => {
    expect(nextRecurringRun(new Date('2026-01-31T09:00:00Z'), 'monthly').toISOString())
      .toBe('2026-02-28T09:00:00.000Z');
    expect(nextRecurringRun(new Date('2026-12-27T09:00:00Z'), 'weekly').toISOString())
      .toBe('2027-01-03T09:00:00.000Z');
    expect(nextRecurringRun(new Date('2026-12-27T09:00:00Z'), 'yearly').toISOString())
      .toBe('2027-12-27T09:00:00.000Z');
  });
  it('a missed backlog advances to one future slot', () => {
    const next = advanceRecurringRun(new Date('2026-01-01T00:00:00Z'), 'monthly', new Date('2026-04-15T00:00:00Z'));
    expect(next.toISOString()).toBe('2026-05-01T00:00:00.000Z');
  });
});

describe('follow fan-out (#40)', () => {
  it('tells followers who were not already told, without the amount', async () => {
    const holder = '11111111-1111-4111-8111-111111111111';
    const follower = '22222222-2222-4222-8222-222222222222';
    const doc = '33333333-3333-4333-8333-333333333333';
    const inserts: unknown[][] = [];
    const db = {
      query: async (sql: string, params: unknown[] = []) => {
        if (sql.includes('document_followers')) return { rows: [{ user_id: follower }, { user_id: holder }] };
        if (sql.includes('INSERT INTO notifications')) {
          inserts.push(params);
          return { rows: (params[0] as string[]).map((user_id) => ({ id: 'x', user_id })) };
        }
        return { rows: [] };
      },
    } as unknown as Db;
    await new NotificationRepository().insertMany(db, [
      { userId: holder, documentId: doc, event: 'approved', payload: { typeCode: 'CDV', amount: '999' } },
    ]);
    expect(inserts.length).toBe(2);
    expect(inserts[1]![0]).toEqual([follower]);
    expect(inserts[1]![2]).toEqual(['followed_paper_update']);
    expect(JSON.parse(String((inserts[1]![3] as string[])[0]))).toEqual({ update: 'approved', typeCode: 'CDV' });
  });
});
