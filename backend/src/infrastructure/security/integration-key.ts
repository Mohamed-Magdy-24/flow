import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname } from 'node:path';
import { secretKeyFrom } from './integration-secret.js';

export interface ResolvedKey {
  /** The key the sealing uses, or null when the installation has none and could not make one. */
  key: Buffer | null;
  /** Where the generated key was kept, for the one log line. */
  path: string | null;
  generated: boolean;
}

/**
 * The key that seals every integration secret.
 *
 * A key in the environment wins, because that is what an installation that manages its own secrets sets.
 * With no key there, one is generated on the first boot and kept in a file only the server can read, so
 * the first person who connects an account never meets a refusal about a key they were never told about.
 *
 * A file that exists but cannot be read is a hard failure on purpose: generating a fresh key over it
 * would leave every stored secret unopenable, and that is worse than not starting.
 */
export function resolveIntegrationKey(configured: string | undefined, filePath: string): ResolvedKey {
  if (configured && configured.trim().length > 0) {
    return { key: secretKeyFrom(configured), path: null, generated: false };
  }
  let existing: string | null = null;
  try {
    existing = readFileSync(filePath, 'utf8').trim();
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code !== 'ENOENT') {
      throw new Error(`The integration sealing key file at ${filePath} cannot be read (${code ?? 'error'}); refusing to start rather than making a new key that would orphan every stored secret`);
    }
  }
  if (existing !== null && existing.length > 0) {
    return { key: secretKeyFrom(existing), path: filePath, generated: false };
  }
  if (existing !== null && existing.length === 0) {
    throw new Error(`The integration sealing key file at ${filePath} is empty; refusing to start rather than replacing it, because a new key would orphan every stored secret`);
  }
  const fresh = randomBytes(32).toString('base64url');
  mkdirSync(dirname(filePath), { recursive: true, mode: 0o700 });
  writeFileSync(filePath, `${fresh}\n`, { mode: 0o600 });
  return { key: secretKeyFrom(fresh), path: filePath, generated: true };
}
