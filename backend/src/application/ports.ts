import type { Readable } from 'node:stream';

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
}

export interface ZipLimits {
  maxEntries: number;
  maxEntryBytes: number;
  maxTotalBytes: number;
}

export class ZipError extends Error {}

/** An open zip file on disk: its entries are read one at a time, never the whole archive in memory. */
export interface ZipArchive {
  readonly entries: readonly ZipEntry[];
  /** Unpacks every entry once, counting real sizes, so an archive over a limit is refused before anything is imported. */
  verify(): Promise<void>;
  /** The unpacked bytes of one entry, streamed from disk. */
  open(entry: ZipEntry): Promise<Readable>;
}

export interface ZipReader {
  open(file: string, limits: ZipLimits): Promise<ZipArchive>;
}
