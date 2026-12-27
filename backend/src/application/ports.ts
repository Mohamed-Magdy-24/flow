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

/** Structured logging for the work that runs without a request: the automation engine and its sweeps. */
export interface Logger {
  info(detail: {[key: string]: unknown}, message: string): void;
  warn(detail: {[key: string]: unknown}, message: string): void;
  error(detail: {[key: string]: unknown}, message: string): void;
}

/** The default: one JSON line per event on stderr, the same shape the database pool logs in. */
export const jsonLogger: Logger = {
  info: (detail, message) => console.log(JSON.stringify({ level: 'info', msg: message, ...detail })),
  warn: (detail, message) => console.warn(JSON.stringify({ level: 'warn', msg: message, ...detail })),
  error: (detail, message) => console.error(JSON.stringify({ level: 'error', msg: message, ...detail })),
};

/** A per-key limit on how often something may happen in a window, for the public webhook route. */
export interface RateLimiter {
  /** Async because the counter may live in a shared store (Redis) rather than this process. */
  allow(key: string): Promise<boolean>;
}

/** One approver's signature mark, matched to a signature line by stage role. */
export interface PdfSignatureStamp {
  roleCode: string;
  signerName: string;
  mime: string;
  bytes: Uint8Array;
}

/** Scanning and rendering a printed PDF form (see domain/pdf-form.ts for the field map). */
export interface PdfFormPort {
  inspect(bytes: Uint8Array): Promise<import('../domain/pdf-form.js').PdfInspection>;
  /** A photographed paper (PNG/JPEG) as a one-page PDF template at the photo's aspect. */
  imageToPdf?(bytes: Uint8Array, kind: 'png' | 'jpeg'): Promise<Uint8Array>;
  /** Page sizes of a stored template, for the mapping overlay's coordinates. */
  pageSizes?(bytes: Uint8Array): Promise<{ width: number; height: number }[]>;
  /** One template page rendered as a PNG for the mapping overlay; null when unavailable. */
  renderPagePng?(bytes: Uint8Array, page: number): Promise<Buffer | null>;
  render(
    template: Uint8Array,
    fields: import('../domain/pdf-form.js').PdfField[],
    values: {[key: string]: unknown},
    signatures: PdfSignatureStamp[],
    options: { mode: 'full' | 'inputs'; offsetX?: number; offsetY?: number },
  ): Promise<Uint8Array>;
}

/** One outbound call to an external system, as an integration endpoint describes it. */
export interface IntegrationTransportInput {
  url: string;
  /** The approved registry destination governing url; the transport dials nothing else. */
  destination: import('../domain/approved-destination.js').ApprovedDestination;
  method: string;
  headers: {[key: string]: string};
  timeoutMs: number;
  /** The endpoint secret in its sealed form; the transport opens it and it never travels further. */
  secretCipher: string | null;
  body: unknown;
}

/** What one attempt came back with; a failure is a result, never a throw. */
export interface IntegrationTransportResult {
  ok: boolean;
  status: number | null;
  text: string;
  latencyMs: number;
  error: string | null;
}

/** The HTTP attempt an integration makes, behind a port so the application never calls fetch itself. */
export interface IntegrationTransport {
  attempt(input: IntegrationTransportInput): Promise<IntegrationTransportResult>;
}
