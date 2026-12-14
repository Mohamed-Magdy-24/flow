import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveIntegrationKey } from '../../src/infrastructure/security/integration-key.js';

/**
 * The key that seals every integration secret. A key in the environment wins; without one a key is
 * generated once and kept, so a first run never refuses a secret over a key nobody was told about.
 */
describe('the sealing key', () => {
  it('uses the environment when there is one, and writes nothing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'flow-key-'));
    const file = join(dir, 'integration-secret.key');
    const resolved = resolveIntegrationKey('a-configured-key-long-enough-to-use', file);
    expect(resolved.generated).toBe(false);
    expect(resolved.key).not.toBeNull();
    expect(() => statSync(file)).toThrow();
  });

  it('generates one on a first boot and keeps it for the next', () => {
    const dir = mkdtempSync(join(tmpdir(), 'flow-key-'));
    const file = join(dir, 'nested', 'integration-secret.key');
    const first = resolveIntegrationKey(undefined, file);
    expect(first.generated).toBe(true);
    expect(first.key).not.toBeNull();
    expect(readFileSync(file, 'utf8').trim().length).toBeGreaterThan(20);

    const second = resolveIntegrationKey(undefined, file);
    expect(second.generated).toBe(false);
    expect(second.key?.equals(first.key as Buffer)).toBe(true);
  });

  it('refuses to start over a key file it cannot read, rather than orphaning every stored secret', () => {
    const dir = mkdtempSync(join(tmpdir(), 'flow-key-'));
    const file = join(dir, 'empty.key');
    writeFileSync(file, '\n', { mode: 0o600 });
    expect(() => resolveIntegrationKey(undefined, file)).toThrow(/empty/);
  });
});
