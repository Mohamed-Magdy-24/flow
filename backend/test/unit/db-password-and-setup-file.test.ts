import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { withDbPassword } from '../../src/config/env.js';
import { removeSetupCodeFile, writeSetupCodeFile } from '../../src/infrastructure/security/setup-code-file.js';

describe('database password is percent-encoded into the URL', () => {
  it('keeps the host when the password has URL delimiters', () => {
    const url = withDbPassword('postgres://flow@db:5432/flow', 'p@ss:w/o#rd');
    const parsed = new URL(url);
    expect(parsed.hostname).toBe('db');
    expect(parsed.port).toBe('5432');
    expect(parsed.pathname).toBe('/flow');
  });

  it('decodes back to the same password', () => {
    const password = 'p@ss:w/o#rd%20';
    const url = withDbPassword('postgres://flow@db:5432/flow', password);
    // The driver decodes the user info, so decoding here gives back exactly the stored password.
    expect(decodeURIComponent(new URL(url).password)).toBe(password);
    expect(new URL(url).hostname).toBe('db');
  });

  it('leaves the URL alone when no password is given', () => {
    expect(withDbPassword('postgres://u:p@h/db', undefined)).toBe('postgres://u:p@h/db');
  });
});

describe('setup code file', () => {
  it('writes the code with owner-only permissions and removes it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'flow-setup-'));
    const file = join(dir, 'nested', 'setup-code');
    await writeSetupCodeFile(file, 'ABC-123');
    expect(readFileSync(file, 'utf8')).toBe('ABC-123\n');
    expect(statSync(file).mode & 0o777).toBe(0o600);
    await removeSetupCodeFile(file);
    await removeSetupCodeFile(file);
    expect(() => readFileSync(file)).toThrow();
  });
});
