import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { RefreshTokenCodec } from '../../application/ports.js';

const ISSUER = 'flow-api';
const AUDIENCE = 'flow-web';

export interface AccessClaims {
  readonly userId: string;
}

export class TokenService {
  private readonly key: Uint8Array;

  constructor(
    secret: string,
    private readonly accessTtlSeconds: number,
  ) {
    this.key = new TextEncoder().encode(secret);
  }

  async signAccess(userId: string): Promise<string> {
    return new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(userId)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${this.accessTtlSeconds}s`)
      .sign(this.key);
  }

  async verifyAccess(token: string): Promise<AccessClaims> {
    const { payload } = await jwtVerify(token, this.key, { issuer: ISSUER, audience: AUDIENCE, algorithms: ['HS256'] });
    if (!payload.sub) throw new Error('missing subject');
    return { userId: payload.sub };
  }
}

export const newRefreshToken = (): string => randomBytes(48).toString('base64url');

export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

export const refreshTokenCodec: RefreshTokenCodec = { generate: newRefreshToken, digest: hashToken };
