import { createHmac, randomBytes } from 'node:crypto';

/**
 * NTLMv2, the handshake a Windows-credential Dynamics NAV instance asks for.
 *
 * NAV's credential type decides the auth, and for `Windows` it is NTLM with
 * the Windows username and password — the web-service access key is refused.
 * Node has no NTLM client and OpenSSL 3 dropped MD4, which NTLM needs for
 * the password hash, so the small pieces live here: MD4 (RFC 1320), the
 * type-1 negotiate message, reading the type-2 challenge, and the type-3
 * authenticate message with an NTLMv2 response (MS-NLMP §3.3.2). No message
 * signing or sealing: NAV's OData service does not require it, and a server
 * that demands signing answers 401, which the connection test reports as an
 * auth refusal instead of pretending.
 *
 * The password is used to compute hashes and is never placed in a message.
 */

// ---------------------------------------------------------------- MD4

const leftRotate = (x: number, n: number): number => (x << n) | (x >>> (32 - n));

/** MD4 of a buffer, as RFC 1320 defines it. NTLM's password hash is MD4 of the UTF-16LE password. */
export function md4(input: Buffer): Buffer {
  const bitLength = input.length * 8;
  const paddedLength = (((input.length + 9 + 63) >> 6) << 6);
  const msg = Buffer.alloc(paddedLength);
  input.copy(msg);
  msg[input.length] = 0x80;
  msg.writeUInt32LE(bitLength >>> 0, paddedLength - 8);
  msg.writeUInt32LE(Math.floor(bitLength / 0x100000000), paddedLength - 4);

  let a = 0x67452301;
  let b = 0xefcdab89;
  let c = 0x98badcfe;
  let d = 0x10325476;
  const f = (x: number, y: number, z: number): number => (x & y) | (~x & z);
  const g = (x: number, y: number, z: number): number => (x & y) | (x & z) | (y & z);
  const h = (x: number, y: number, z: number): number => x ^ y ^ z;

  for (let block = 0; block < paddedLength; block += 64) {
    const x: number[] = [];
    for (let i = 0; i < 16; i += 1) x.push(msg.readUInt32LE(block + i * 4));
    const aa = a; const bb = b; const cc = c; const dd = d;
    // Round 1
    const r1: [number, number][] = [[0, 3], [1, 7], [2, 11], [3, 19], [4, 3], [5, 7], [6, 11], [7, 19], [8, 3], [9, 7], [10, 11], [11, 19], [12, 3], [13, 7], [14, 11], [15, 19]];
    const regs = [a, b, c, d];
    const step = (fn: (x: number, y: number, z: number) => number, k: number, s: number, constant: number, i: number): void => {
      const target = (4 - (i % 4)) % 4; // a, d, c, b, a, d, ...
      const [x1, x2, x3] = [regs[(target + 1) % 4]!, regs[(target + 2) % 4]!, regs[(target + 3) % 4]!];
      regs[target] = leftRotate((regs[target]! + fn(x1, x2, x3) + x[k]! + constant) | 0, s);
    };
    r1.forEach(([k, s], i) => step(f, k, s, 0, i));
    // Round 2
    const r2k = [0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14, 3, 7, 11, 15];
    const r2s = [3, 5, 9, 13];
    r2k.forEach((k, i) => step(g, k, r2s[i % 4]!, 0x5a827999, i));
    // Round 3
    const r3k = [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15];
    const r3s = [3, 9, 11, 15];
    r3k.forEach((k, i) => step(h, k, r3s[i % 4]!, 0x6ed9eba1, i));
    a = (aa + regs[0]!) | 0;
    b = (bb + regs[1]!) | 0;
    c = (cc + regs[2]!) | 0;
    d = (dd + regs[3]!) | 0;
  }
  const out = Buffer.alloc(16);
  out.writeUInt32LE(a >>> 0, 0);
  out.writeUInt32LE(b >>> 0, 4);
  out.writeUInt32LE(c >>> 0, 8);
  out.writeUInt32LE(d >>> 0, 12);
  return out;
}

// ---------------------------------------------------------------- messages

const SIGNATURE = Buffer.from('NTLMSSP\0', 'latin1');
const FLAG_UNICODE = 0x00000001;
const FLAG_REQUEST_TARGET = 0x00000004;
const FLAG_NTLM = 0x00000200;
const FLAG_ALWAYS_SIGN = 0x00008000;
const FLAG_EXTENDED_SESSION_SECURITY = 0x00080000;
const FLAG_TARGET_INFO = 0x00800000;
const FLAG_VERSION = 0x02000000;
const FLAG_128 = 0x20000000;
const FLAG_KEY_EXCH = 0x40000000;
const FLAG_56 = 0x80000000;
const CLIENT_FLAGS =
  FLAG_UNICODE | FLAG_REQUEST_TARGET | FLAG_NTLM | FLAG_ALWAYS_SIGN |
  FLAG_EXTENDED_SESSION_SECURITY | FLAG_TARGET_INFO | FLAG_VERSION |
  FLAG_128 | FLAG_KEY_EXCH | FLAG_56;

/** The type-1 negotiate message, base64 for the Authorization header. */
export function ntlmType1(domain = '', workstation = ''): string {
  const domainBuf = Buffer.from(domain, 'latin1');
  const workstationBuf = Buffer.from(workstation, 'latin1');
  const headerLength = 40;
  const msg = Buffer.alloc(headerLength + domainBuf.length + workstationBuf.length);
  SIGNATURE.copy(msg, 0);
  msg.writeUInt32LE(1, 8);
  msg.writeUInt32LE(CLIENT_FLAGS >>> 0, 12);
  msg.writeUInt16LE(domainBuf.length, 16);
  msg.writeUInt16LE(domainBuf.length, 18);
  msg.writeUInt32LE(headerLength, 20);
  msg.writeUInt16LE(workstationBuf.length, 24);
  msg.writeUInt16LE(workstationBuf.length, 26);
  msg.writeUInt32LE(headerLength + domainBuf.length, 28);
  // Version: 6.1 build 7601, revision 15 — what Windows clients send.
  msg[32] = 6; msg[33] = 1;
  msg.writeUInt16LE(7601, 34);
  msg[39] = 15;
  domainBuf.copy(msg, headerLength);
  workstationBuf.copy(msg, headerLength + domainBuf.length);
  return msg.toString('base64');
}

export interface NtlmChallenge {
  serverChallenge: Buffer;
  targetInfo: Buffer;
  flags: number;
}

/** Reads a type-2 challenge (the base64 after `NTLM ` in WWW-Authenticate). */
export function parseNtlmChallenge(base64: string): NtlmChallenge {
  const msg = Buffer.from(base64, 'base64');
  if (msg.length < 48 || !msg.subarray(0, 8).equals(SIGNATURE) || msg.readUInt32LE(8) !== 2) {
    throw new Error('The server sent an NTLM challenge that could not be read');
  }
  const flags = msg.readUInt32LE(20);
  const serverChallenge = Buffer.from(msg.subarray(24, 32));
  let targetInfo = Buffer.alloc(0);
  if (msg.length >= 48) {
    const length = msg.readUInt16LE(40);
    const offset = msg.readUInt32LE(44);
    if (length > 0 && offset + length <= msg.length) targetInfo = Buffer.from(msg.subarray(offset, offset + length));
  }
  return { serverChallenge, targetInfo, flags };
}

const utf16le = (value: string): Buffer => Buffer.from(value, 'utf16le');
const hmacMd5 = (key: Buffer, data: Buffer): Buffer => createHmac('md5', key).update(data).digest();

/** NTOWFv2: HMAC-MD5 over MD4(password), keyed text is upper-case user + domain as given. */
export function ntowfV2(username: string, domain: string, password: string): Buffer {
  return hmacMd5(md4(utf16le(password)), utf16le(username.toUpperCase() + domain));
}

export interface NtlmCredentials {
  username: string;
  password: string;
  domain?: string;
  workstation?: string;
}

/**
 * The type-3 authenticate message answering a challenge. `clientChallenge`
 * and `timestamp` (Windows FILETIME) are seams for tests; production values
 * are random and now.
 */
export function ntlmType3(
  challenge: NtlmChallenge,
  credentials: NtlmCredentials,
  seams: { clientChallenge?: Buffer; timestamp?: bigint } = {},
): string {
  const domain = credentials.domain ?? '';
  const workstation = credentials.workstation ?? '';
  const clientChallenge = seams.clientChallenge ?? randomBytes(8);
  // FILETIME: 100-nanosecond ticks since 1601-01-01.
  const timestamp = seams.timestamp ?? BigInt(Date.now() + 11644473600000) * 10000n;
  const key = ntowfV2(credentials.username, domain, credentials.password);

  // LMv2 response (extended session security form).
  const lmResponse = Buffer.concat([
    hmacMd5(key, Buffer.concat([challenge.serverChallenge, clientChallenge])),
    clientChallenge,
  ]);

  // NTLMv2 blob and proof.
  const blob = Buffer.alloc(28 + challenge.targetInfo.length + 4);
  blob[0] = 1; blob[1] = 1; // response type + hi response type
  blob.writeBigUInt64LE(timestamp, 8);
  clientChallenge.copy(blob, 16);
  challenge.targetInfo.copy(blob, 28);
  const proof = hmacMd5(key, Buffer.concat([challenge.serverChallenge, blob]));
  const ntResponse = Buffer.concat([proof, blob]);

  const domainBuf = utf16le(domain);
  const userBuf = utf16le(credentials.username);
  const workstationBuf = utf16le(workstation);
  const headerLength = 72;
  const fields: Buffer[] = [lmResponse, ntResponse, domainBuf, userBuf, workstationBuf, Buffer.alloc(0)];
  const total = headerLength + fields.reduce((sum, f) => sum + f.length, 0);
  const msg = Buffer.alloc(total);
  SIGNATURE.copy(msg, 0);
  msg.writeUInt32LE(3, 8);
  let offset = headerLength;
  fields.forEach((field, i) => {
    const at = 12 + i * 8;
    msg.writeUInt16LE(field.length, at);
    msg.writeUInt16LE(field.length, at + 2);
    msg.writeUInt32LE(offset, at + 4);
    field.copy(msg, offset);
    offset += field.length;
  });
  msg.writeUInt32LE(CLIENT_FLAGS >>> 0, 60);
  msg[64] = 6; msg[65] = 1;
  msg.writeUInt16LE(7601, 66);
  msg[71] = 15;
  return msg.toString('base64');
}

/** The challenge token from a WWW-Authenticate header value, or null when NTLM is not offered. */
export function ntlmChallengeFrom(header: string | null | undefined): string | null {
  if (!header) return null;
  for (const part of header.split(',')) {
    const trimmed = part.trim();
    const match = /^NTLM\s+([A-Za-z0-9+/=]+)$/i.exec(trimmed);
    if (match) return match[1] as string;
  }
  return null;
}
