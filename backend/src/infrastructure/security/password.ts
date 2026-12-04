import { hash, verify } from '@node-rs/argon2';
import type { PasswordHasher } from '../../application/ports.js';

// Argon2id (algorithm 2) with library defaults tuned for interactive logins.
const OPTIONS = { algorithm: 2 as const, memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export const hashPassword = (plain: string): Promise<string> => hash(plain, OPTIONS);

export async function verifyPassword(hashed: string, plain: string): Promise<boolean> {
  try {
    return await verify(hashed, plain);
  } catch {
    return false;
  }
}

export const passwordHasher: PasswordHasher = { hash: hashPassword, verify: verifyPassword };
