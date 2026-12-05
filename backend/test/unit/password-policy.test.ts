import { describe, expect, it } from 'vitest';
import { passwordProblems } from '../../src/domain/password-policy.js';
import { isCommonPassword } from '../../src/domain/common-passwords.js';
import { createPasswordHasher } from '../../src/infrastructure/security/password.js';

describe('password policy', () => {
  it('accepts a long passphrase that is not on any list', () => {
    expect(passwordProblems('Quiet-Harbor-Lantern-77', { email: 'hana@x.test', fullName: 'Hana Employee' })).toEqual([]);
  });

  it('enforces the length limits', () => {
    expect(passwordProblems('Ab1!xyz')).toEqual(['too_short']);
    expect(passwordProblems('a'.repeat(129) + 'B1')).toEqual(['too_long']);
  });

  it('refuses common passwords, including with trailing digits or symbols', () => {
    expect(isCommonPassword('Password')).toBe(true);
    expect(passwordProblems('Password123!')).toContain('common');
    expect(passwordProblems('qwerty123')).toContain('common');
  });

  it('refuses the account email name and full name parts', () => {
    expect(passwordProblems('hana.employee-2026', { email: 'hana.employee@x.test' })).toContain('contains_email');
    expect(passwordProblems('Omar-Long-Phrase-1', { fullName: 'Omar Employee' })).toContain('contains_name');
  });

  it('refuses one repeated character and a plain run', () => {
    expect(passwordProblems('aaaaaaaaaa')).toContain('repeated');
    expect(passwordProblems('abcdefghij')).toContain('sequence');
    expect(passwordProblems('87654321')).toContain('sequence');
  });

  it('does not refuse a password that only shares a short word with the name', () => {
    expect(passwordProblems('Ali-Quiet-Harbor-77', { fullName: 'Al Ko' })).toEqual([]);
  });
});

describe('password hashing', () => {
  it('verifies a hash made with other cost settings, because the hash records its own settings', async () => {
    const old = createPasswordHasher({ memoryKib: 19_456, timeCost: 2, parallelism: 1 });
    const stronger = createPasswordHasher({ memoryKib: 24_576, timeCost: 3, parallelism: 1 });
    const stored = await old.hash('Correct-Horse-Battery-9');
    expect(await stronger.verify(stored, 'Correct-Horse-Battery-9')).toBe(true);
    expect(await stronger.verify(stored, 'wrong')).toBe(false);
  });

  it('returns false instead of throwing for a malformed stored hash', async () => {
    expect(await createPasswordHasher().verify('not-a-hash', 'x')).toBe(false);
  });
});
