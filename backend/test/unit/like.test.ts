import { describe, expect, it } from 'vitest';
import { containsPattern, escapeLike } from '../../src/infrastructure/db/like.js';

describe('LIKE escaping', () => {
  it('escapes percent, underscore and backslash', () => {
    expect(escapeLike('50%_off\\x')).toBe('50\\%\\_off\\\\x');
  });

  it('wraps the escaped text for a contains search', () => {
    expect(containsPattern('a%b')).toBe('%a\\%b%');
    expect(containsPattern('plain')).toBe('%plain%');
  });
});
