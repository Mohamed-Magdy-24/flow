import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * Endpoint secrets are stored the way every other credential is: never in the clear. The value is
 * sealed with AES-256-GCM under a key from the environment, so a database copy alone cannot read it
 * and a save without a key is refused instead of falling back to plaintext.
 */
const KEY_BYTES = 32;
const IV_BYTES = 12;

/** The key from configuration, or null when the installation has not set one. */
export function secretKeyFrom(configured: string | undefined): Buffer | null {
  if (!configured || configured.trim().length === 0) return null;
  const raw = configured.trim();
  // A hex or base64 key of the right length is used as given; anything else is hashed to 32 bytes so a
  // passphrase still yields a real key rather than a short one.
  const asHex = /^[0-9a-fA-F]{64}$/.test(raw) ? Buffer.from(raw, 'hex') : null;
  if (asHex) return asHex;
  const asB64 = /^[A-Za-z0-9+/=]{43,44}$/.test(raw) ? Buffer.from(raw, 'base64') : null;
  if (asB64 && asB64.length === KEY_BYTES) return asB64;
  return createHash('sha256').update(raw).digest();
}

export class IntegrationSecret {
  constructor(private readonly key: Buffer | null) {}

  /** True when this installation can keep a secret at all. */
  get available(): boolean {
    return this.key !== null;
  }

  /** Seals a secret for storage: iv.tag.ciphertext, base64url. */
  seal(plain: string): string {
    if (!this.key) throw new Error('INTEGRATION_SECRET_KEY is not set');
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [iv.toString('base64url'), tag.toString('base64url'), body.toString('base64url')].join('.');
  }

  /** Opens a stored secret. A value that cannot be opened returns null, never a guess. */
  open(sealed: string | null): string | null {
    if (!sealed || !this.key) return null;
    const [ivPart, tagPart, bodyPart] = sealed.split('.');
    if (!ivPart || !tagPart || !bodyPart) return null;
    try {
      const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(ivPart, 'base64url'));
      decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
      return Buffer.concat([decipher.update(Buffer.from(bodyPart, 'base64url')), decipher.final()]).toString('utf8');
    } catch {
      return null;
    }
  }
}
