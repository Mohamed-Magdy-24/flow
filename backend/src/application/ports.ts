/**
 * Ports: what the application layer needs from the outside world, defined here so
 * services depend on these interfaces and infrastructure implements them
 * (see composition.ts for the wiring).
 */

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hashed: string, plain: string): Promise<boolean>;
}

/** A freshly signed access token, with the id and expiry the revocation list needs. */
export interface AccessTokenIssue {
  token: string;
  jti: string;
  expiresAt: Date;
}

export interface AccessTokenSigner {
  signAccess(userId: string): Promise<AccessTokenIssue>;
}

export interface RefreshTokenCodec {
  /** A fresh random refresh token. */
  generate(): string;
  /** The stored, non-reversible form of a token or lookup key. */
  digest(value: string): string;
}

export interface Extracted {
  text: string;
  source: 'text' | 'pdf' | 'ocr';
}

export interface TextExtractor {
  extract(mimeType: string, fileName: string, data: Buffer): Promise<Extracted | null>;
}

export interface ZipEntry {
  name: string;
  data: Buffer;
}

export interface ZipLimits {
  maxEntries: number;
  maxEntryBytes: number;
  maxTotalBytes: number;
}

export class ZipError extends Error {}

export interface ZipReader {
  read(buf: Buffer, limits: ZipLimits): ZipEntry[];
}
