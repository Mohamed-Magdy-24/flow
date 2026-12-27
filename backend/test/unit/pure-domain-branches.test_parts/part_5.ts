import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { AppError, conflict, forbidden, invalid, notFound, passwordChangeRequired, tooBusy, unauthorized } from '../../../src/shared/errors.js';
import { LruCache } from '../../../src/shared/lru-cache.js';
import { peekHead } from '../../../src/shared/peek-stream.js';

describe('shared primitives', () => {
  it('the LRU evicts the least recently used, and a read counts as use', () => {
    expect(() => new LruCache(0)).toThrow(RangeError);
    expect(() => new LruCache(1.5)).toThrow(RangeError);
    expect(() => new LruCache(Number.NaN)).toThrow(RangeError);
    const cache = new LruCache<string, number>(2);
    expect(cache.get('missing')).toBeUndefined();
    cache.set('a', 1);
    cache.set('b', 2);
    expect(cache.size).toBe(2);
    expect(cache.get('a')).toBe(1);
    cache.set('c', 3);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe(1);
    cache.set('a', 10);
    cache.set('d', 4);
    expect(cache.get('c')).toBeUndefined();
    expect(cache.get('a')).toBe(10);
    cache.delete('a');
    expect(cache.get('a')).toBeUndefined();
    cache.clear();
    expect(cache.size).toBe(0);
    const single = new LruCache<string, number>(1);
    single.set('x', 1);
    single.set('y', 2);
    expect(single.get('x')).toBeUndefined();
    expect(single.get('y')).toBe(2);
  });

  it('every error factory carries its code, status and fields', () => {
    expect(unauthorized()).toMatchObject({ code: 'unauthorized', httpStatus: 401, message: 'Authentication required' });
    expect(unauthorized('Sign in again').message).toBe('Sign in again');
    expect(forbidden()).toMatchObject({ code: 'forbidden', httpStatus: 403, message: 'Not allowed' });
    expect(forbidden('No', 'rule-1', 'hard-deny')).toMatchObject({ rule: 'rule-1', ruleReason: 'hard-deny' });
    expect(passwordChangeRequired()).toMatchObject({ code: 'password_change_required', httpStatus: 403 });
    expect(notFound()).toMatchObject({ code: 'not_found', httpStatus: 404 });
    expect(conflict('Taken', { roleCode: 'role_taken' })).toMatchObject({ code: 'conflict', httpStatus: 409, fields: { roleCode: 'role_taken' } });
    expect(invalid('Bad', { amount: 'required' })).toMatchObject({ code: 'validation_failed', httpStatus: 422 });
    expect(tooBusy('Busy')).toMatchObject({ code: 'too_busy', httpStatus: 429 });
    expect(new AppError('bad_request', 'Bad request')).toMatchObject({ code: 'bad_request', httpStatus: 400 });
    expect(new AppError('locked', 'Locked')).toMatchObject({ code: 'locked', httpStatus: 423 });
  });

  it('peeking at a stream head loses none of it', async () => {
    const collect = async (stream: Readable): Promise<string> => {
      const parts: Buffer[] = [];
      for await (const chunk of stream) parts.push(Buffer.from(chunk as Buffer));
      return Buffer.concat(parts).toString('utf8');
    };
    const first = await peekHead(Readable.from(['ab', 'cdef', 'gh']), 4);
    expect(first.head.toString('utf8')).toBe('abcd');
    expect(await collect(first.stream)).toBe('abcdefgh');

    const short = await peekHead(Readable.from([Buffer.from('xy')]), 10);
    expect(short.head.toString('utf8')).toBe('xy');
    expect(await collect(short.stream)).toBe('xy');

    const empty = await peekHead(Readable.from([]), 4);
    expect(empty.head.length).toBe(0);
    expect(await collect(empty.stream)).toBe('');

    const zero = await peekHead(Readable.from(['data']), 0);
    expect(zero.head.length).toBe(0);
    expect(await collect(zero.stream)).toBe('data');
  });
});
