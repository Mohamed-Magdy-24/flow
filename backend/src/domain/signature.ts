import { invalid } from '../shared/errors.js';

/** Signature images are stored as the drawn or uploaded picture; nothing else is accepted. */
export const SIGNATURE_MIME = ['image/png', 'image/jpeg'] as const;
export type SignatureMime = (typeof SIGNATURE_MIME)[number];

export interface SignaturePayload {
  readonly mime: string;
  /** Base64, with or without a data: prefix. */
  readonly data: string;
}

export interface DecodedSignature {
  readonly mime: SignatureMime;
  readonly bytes: Buffer;
}

const MAGIC: Record<SignatureMime, readonly number[]> = {
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  'image/jpeg': [0xff, 0xd8, 0xff],
};

/**
 * Decodes the signature an approver drew or uploaded. The bytes must match the declared type, so a
 * renamed file cannot pass as a signature, and the size limit keeps one approval from bloating a row.
 */
export function decodeSignature(payload: SignaturePayload | null | undefined, maxBytes: number): DecodedSignature | null {
  if (!payload) return null;
  if (!SIGNATURE_MIME.includes(payload.mime as SignatureMime)) throw invalid('A signature must be a PNG or JPEG image', { signature: 'mime' });
  const base64 = payload.data.replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  if (base64.length === 0) throw invalid('The signature image is empty', { signature: 'empty' });
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) throw invalid('The signature image is not valid base64', { signature: 'encoding' });
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length === 0) throw invalid('The signature image is empty', { signature: 'empty' });
  if (bytes.length > maxBytes) throw invalid('The signature image is too large', { signature: 'size' });
  const magic = MAGIC[payload.mime as SignatureMime];
  if (!magic.every((byte, i) => bytes[i] === byte)) throw invalid('The signature image does not match its type', { signature: 'content' });
  return { mime: payload.mime as SignatureMime, bytes };
}
