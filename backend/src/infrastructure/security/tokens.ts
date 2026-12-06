import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { AccessTokenIssue, RefreshTokenCodec } from '../../application/ports.js';

const ISSUER = 'flow-api';
const AUDIENCE = 'flow-web';

export interface AccessClaims {
  readonly userId: string;
  /** Token id. A token without one is refused, so it cannot be checked against the revocation list. */
  readonly jti: string;
}

export class TokenService {
  private readonly key: Uint8Array;

  constructor(
    secret: string,
    private readonly accessTtlSeconds: number,
  ) {
    this.key = new TextEncoder().encode(secret);
  }

  async signAccess(userId: string): Promise<AccessTokenIssue> {
    const jti = randomUUID();
    const issuedAt = Math.floor(Date.now() / 1000);
    const expiresAt = issuedAt + this.accessTtlSeconds;
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(userId)
      .setJti(jti)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt(issuedAt)
      .setExpirationTime(expiresAt)
      .sign(this.key);
    return { token, jti, expiresAt: new Date(expiresAt * 1000) };
  }

  async verifyAccess(token: string): Promise<AccessClaims> {
    const { payload } = await jwtVerify(token, this.key, { issuer: ISSUER, audience: AUDIENCE, algorithms: ['HS256'] });
    if (!payload.sub) throw new Error('missing subject');
    if (typeof payload.jti !== 'string' || payload.jti === '') throw new Error('missing token id');
    if (typeof payload.exp !== 'number') throw new Error('missing expiry');
    return { userId: payload.sub, jti: payload.jti };
  }
}

export const newRefreshToken = (): string => randomBytes(48).toString('base64url');

export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

export const refreshTokenCodec: RefreshTokenCodec = { generate: newRefreshToken, digest: hashToken };
