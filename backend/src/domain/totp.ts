import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import QRCode from 'qrcode-generator';

/**
 * TOTP (RFC 6238) over HOTP (RFC 4226), written on node:crypto alone: the algorithm is thirty
 * lines and a dependency for it would be one more thing to audit. Secrets travel as base32
 * (RFC 4648, no padding), which is what authenticator apps read from the otpauth URI.
 */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Buffer | null {
  const clean = text.toUpperCase().replace(/[\s=-]/g, '');
  if (clean.length === 0) return null;
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    const digit = BASE32_ALPHABET.indexOf(ch);
    if (digit < 0) return null;
    value = (value << 5) | digit;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** A fresh shared secret. 20 bytes is the RFC 4226 recommendation and what authenticators expect. */
export function newTotpSecret(secretBytes: number): { bytes: Buffer; base32: string } {
  const bytes = randomBytes(secretBytes);
  return { bytes, base32: base32Encode(bytes) };
}

export interface TotpSettings {
  digits: number;
  periodSeconds: number;
  /** Time steps either side of now that still verify, for clocks that drift. */
  windowSteps: number;
}

/** The code for one counter value. Exported for the RFC test vectors. */
export function hotpCode(secret: Buffer, counter: number, digits: number): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', secret).update(message).digest();
  const offset = (digest[digest.length - 1] ?? 0) & 0x0f;
  const binary =
    (((digest[offset] ?? 0) & 0x7f) << 24) |
    (((digest[offset + 1] ?? 0) & 0xff) << 16) |
    (((digest[offset + 2] ?? 0) & 0xff) << 8) |
    ((digest[offset + 3] ?? 0) & 0xff);
  return String(binary % 10 ** digits).padStart(digits, '0');
}

export const totpCounter = (atMs: number, periodSeconds: number): number => Math.floor(atMs / (periodSeconds * 1000));

/**
 * Checks a typed code against the secret. Returns the counter it matched, or null. The caller
 * stores that counter and refuses anything at or before it next time, so one code works once.
 * Every candidate in the window is compared, in constant time, so the answer does not say which
 * step matched.
 */
export function verifyTotp(secret: Buffer, code: string, settings: TotpSettings, atMs = Date.now()): number | null {
  const typed = code.replace(/\s/g, '');
  if (!new RegExp(`^\\d{${settings.digits}}$`).test(typed)) return null;
  const now = totpCounter(atMs, settings.periodSeconds);
  let matched: number | null = null;
  for (let step = -settings.windowSteps; step <= settings.windowSteps; step += 1) {
    const counter = now + step;
    if (counter < 0) continue;
    const expected = Buffer.from(hotpCode(secret, counter, settings.digits));
    if (timingSafeEqual(expected, Buffer.from(typed))) matched = counter;
  }
  return matched;
}

/** The otpauth:// URI an authenticator app reads, from the QR code or typed by hand. */
export function otpauthUri(issuer: string, account: string, secretBase32: string, settings: TotpSettings): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  const params = new URLSearchParams({
    secret: secretBase32,
    issuer,
    algorithm: 'SHA1',
    digits: String(settings.digits),
    period: String(settings.periodSeconds),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

/**
 * One recovery code: 16 base32 characters (80 bits) in four groups, shown once and stored hashed.
 * The grouping is for reading it back off paper; verification ignores case, spaces and dashes.
 */
export function newRecoveryCode(): string {
  const raw = base32Encode(randomBytes(10));
  return [raw.slice(0, 4), raw.slice(4, 8), raw.slice(8, 12), raw.slice(12, 16)].join('-');
}

export const normalizeRecoveryCode = (code: string): string => code.toUpperCase().replace(/[^A-Z2-7]/g, '');

export const isRecoveryCodeShape = (code: string): boolean => normalizeRecoveryCode(code).length === 16;

/**
 * The QR code for an otpauth URI as rows of '1' (dark) and '0' (light), without a quiet zone.
 * The clients draw it themselves, so no client needs a QR library and no markup crosses the wire.
 */
export function qrModules(text: string): string[] {
  const qr = QRCode(0, 'M');
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const rows: string[] = [];
  for (let row = 0; row < count; row += 1) {
    let line = '';
    for (let col = 0; col < count; col += 1) line += qr.isDark(row, col) ? '1' : '0';
    rows.push(line);
  }
  return rows;
}
