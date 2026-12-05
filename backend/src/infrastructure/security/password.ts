import { hash, verify } from '@node-rs/argon2';
import { ARGON2_DEFAULTS } from '../../config/env.js';
import type { PasswordHasher } from '../../application/ports.js';

export interface Argon2Settings {
  memoryKib: number;
  timeCost: number;
  parallelism: number;
}

/** Argon2id (algorithm 2). The cost settings come from config; the stored hash records them, so old hashes still verify after a change. */
export function createPasswordHasher(settings: Argon2Settings = ARGON2_DEFAULTS): PasswordHasher {
  const options = { algorithm: 2 as const, memoryCost: settings.memoryKib, timeCost: settings.timeCost, parallelism: settings.parallelism };
  return {
    hash: (plain) => hash(plain, options),
    verify: async (hashed, plain) => {
      try {
        return await verify(hashed, plain);
      } catch {
        return false;
      }
    },
  };
}

/** Used by the seed scripts and tests, which run without the API config. */
export const passwordHasher: PasswordHasher = createPasswordHasher();
export const hashPassword = (plain: string): Promise<string> => passwordHasher.hash(plain);
