import { describe, expect, it } from 'vitest';
import { chunks, NOTIFY_IDS_PER_CHUNK } from '../../src/infrastructure/repositories/notification-repository.js';

describe('notification fan-out chunks', () => {
  it('splits recipient lists so every pg_notify payload stays far under 8000 bytes', () => {
    const ids = Array.from({ length: 250 }, (_, i) => `${i}`);
    const out = chunks(ids, NOTIFY_IDS_PER_CHUNK);
    expect(out.length).toBe(3);
    expect(out[0]!.length).toBe(100);
    expect(out[2]!.length).toBe(50);
    // A uuid is 36 chars; a chunk of them as JSON stays well below the NOTIFY byte limit.
    const uuids = Array.from({ length: NOTIFY_IDS_PER_CHUNK }, () => 'a'.repeat(36));
    expect(JSON.stringify({ userIds: uuids }).length).toBeLessThan(8000);
  });

  it('handles empty and exact-boundary lists', () => {
    expect(chunks([], 100)).toEqual([]);
    expect(chunks([1, 2], 2)).toEqual([[1, 2]]);
  });
});
