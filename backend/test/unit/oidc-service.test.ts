import { createHash, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type pg from 'pg';
import { buildOidcConfig, type OidcEnv } from '../../src/config/oidc-config.js';
import type { AppConfig } from '../../src/config/env.js';
import { OidcService } from '../../src/application/oidc/oidc-service.js';
import type { OidcClient } from '../../src/application/oidc/oidc-client.js';
import type { OidcIdentity } from '../../src/application/oidc/oidc-types.js';
import { IntegrationSecret, secretKeyFrom } from '../../src/infrastructure/security/integration-secret.js';

const ISSUER = 'https://login.example.com/tenant';
const digest = (v: string) => createHash('sha256').update(v).digest('hex');

function harness(over: {
  identity?: OidcIdentity;
  account?: { id: string; status: string } | null;
  linkedUserId?: string | null;
  subjectForUser?: string | null;
  totpEnabled?: boolean;
  enabled?: boolean;
  domains?: string;
} = {}) {
  const identity = over.identity ?? {
    subject: 'subject-1', email: 'person@example.com', emailVerified: true,
  };
  const account = over.account === undefined ? { id: 'user-1', status: 'active' } : over.account;
  const transactions = new Map<string, Record<string, unknown>>();
  const audits: { action: string }[] = [];
  const links: unknown[] = [];
  const challenges: unknown[] = [];
  const repo = {
    purgeExpired: async () => undefined,
    createTransaction: async (_db: unknown, row: Record<string, unknown>) => {
      transactions.set(row.stateHash as string, { ...row, status: 'pending' });
    },
    claimTransaction: async (_db: unknown, stateHash: string) => {
      const tx = transactions.get(stateHash);
      if (!tx || tx.status !== 'pending') return null;
      tx.status = 'exchanging';
      return {
        clientKind: tx.clientKind, nonce: tx.nonce,
        codeVerifierSealed: tx.codeVerifierSealed, rememberMe: tx.rememberMe,
        bindingHash: tx.bindingHash,
      };
    },
    finishTransaction: async (_db: unknown, stateHash: string, finish: Record<string, unknown>) => {
      const tx = transactions.get(stateHash);
      if (!tx || tx.status !== 'exchanging') return false;
      Object.assign(tx, finish);
      return true;
    },
    deleteTransaction: async (_db: unknown, stateHash: string) => {
      transactions.delete(stateHash);
    },
    takeClaim: async (_db: unknown, bindingHash: string) => {
      for (const [key, tx] of transactions) {
        if (tx.bindingHash !== bindingHash) continue;
        if (tx.status === 'ready' || tx.status === 'failed') {
          transactions.delete(key);
          return {
            status: tx.status, userId: tx.userId ?? null,
            outcome: tx.outcome ?? null, rememberMe: tx.rememberMe,
          };
        }
        return { status: tx.status, userId: null, outcome: null, rememberMe: tx.rememberMe };
      }
      return null;
    },
    identityUserId: async () => over.linkedUserId ?? null,
    identityForUser: async () => over.subjectForUser ?? null,
    linkIdentity: async (_db: unknown, link: unknown) => {
      links.push(link);
      return true;
    },
    touchIdentity: async () => undefined,
  };
  const client = {
    discovery: async () => ({
      issuer: ISSUER, authorizationEndpoint: `${ISSUER}/authorize`,
      tokenEndpoint: `${ISSUER}/token`, jwksUri: `${ISSUER}/jwks`, userinfoEndpoint: null,
    }),
    authorizationUrl: (_d: unknown, input: { state: string }) =>
      `${ISSUER}/authorize?state=${input.state}`,
    exchange: async () => identity,
  };
  const env: OidcEnv = {
    OIDC_ENABLED: over.enabled === false ? 'false' : 'true',
    OIDC_ISSUER: ISSUER,
    OIDC_CLIENT_ID: 'flow-client',
    OIDC_CLIENT_SECRET: 'provider-secret',
    OIDC_REDIRECT_URI: 'https://flow.example.com/api/v1/auth/oidc/callback',
    OIDC_CLIENT_AUTH_METHOD: 'client_secret_basic',
    OIDC_ALLOWED_EMAIL_DOMAINS: over.domains,
    OIDC_TRANSACTION_TTL_SECONDS: 600,
    OIDC_CLAIM_TTL_SECONDS: 180,
    OIDC_HTTP_TIMEOUT_MS: 5_000,
    OIDC_CLOCK_TOLERANCE_SECONDS: 60,
  };
  const pool = {
    connect: async () => ({ query: async () => ({ rows: [] }), release: () => undefined }),
  } as unknown as pg.Pool;
  const service = new OidcService({
    pool,
    config: { oidc: buildOidcConfig(env), pin: { challengeTtlSeconds: 300 } } as unknown as AppConfig,
    client: client as unknown as OidcClient,
    repo: repo as never,
    users: {
      findAuthByEmail: async () => account
        ? { ...account, passwordHash: 'hash', failedLogins: 0, lockedUntil: null }
        : null,
      loadPrincipal: async (_db: unknown, id: string) =>
        account && account.id === id && account.status === 'active' ? { id } : null,
    } as never,
    pin: {
      find: async () => (over.totpEnabled ? { pinHash: 'hash', failedAttempts: 0, lockedUntil: null } : null),
      createChallenge: async (...args: unknown[]) => { challenges.push(args); },
    } as never,
    audit: {
      append: async (_tx: unknown, entry: { action: string }) => { audits.push(entry); },
    } as never,
    auth: {
      issue: async (userId: string) => ({
        accessToken: `access-${userId}`, refreshToken: 'refresh', expiresIn: 900,
      }),
    } as never,
    secrets: new IntegrationSecret(secretKeyFrom('unit-test-key')),
    digest,
    newToken: () => randomBytes(32).toString('base64url'),
  });
  return { service, transactions, audits, links, challenges };
}

async function started(h: ReturnType<typeof harness>, kind: 'web' | 'mobile' = 'web') {
  const start = await h.service.start(kind, true);
  const state = new URL(start.authorizationUrl).searchParams.get('state')!;
  return { start, state };
}

describe('OIDC sign-in service (#58)', () => {
  it('refuses everything while disabled and reports disabled status', async () => {
    const h = harness({ enabled: false });
    expect(h.service.status()).toEqual({ enabled: false, label: null });
    await expect(h.service.start('web', false)).rejects.toThrow(/not enabled/);
    await expect(h.service.claim('x'.repeat(32))).rejects.toThrow(/not enabled/);
  });

  it('web: links by verified email to the active account and issues a session', async () => {
    const h = harness();
    const { start, state } = await started(h);
    const result = await h.service.callback({ code: 'code', state, bindingSecret: start.bindingSecret });
    expect(result).toMatchObject({
      clientKind: 'web', rememberMe: true,
      outcome: { kind: 'session', pair: { accessToken: 'access-user-1' } },
    });
    expect(h.links).toHaveLength(1);
    expect(h.audits.map((a) => a.action)).toEqual(['oidc_identity_linked', 'oidc_login']);
    // The state is single-use: presenting it again is refused.
    await expect(h.service.callback({ code: 'code', state, bindingSecret: start.bindingSecret }))
      .rejects.toThrow(/could not sign you in/);
  });

  it('web: a callback without the binding cookie is refused (login CSRF)', async () => {
    const h = harness();
    const { state } = await started(h);
    await expect(h.service.callback({ code: 'code', state, bindingSecret: null }))
      .resolves.toEqual({ clientKind: 'web', failed: true });
    expect(h.links).toHaveLength(0);
  });

  it('never provisions: unknown email, unverified email and disabled account refuse', async () => {
    for (const over of [
      { account: null },
      { identity: { subject: 's', email: 'person@example.com', emailVerified: false } },
      { account: { id: 'user-1', status: 'disabled' } },
      { domains: 'other.example.com' },
    ]) {
      const h = harness(over);
      const { start, state } = await started(h);
      await expect(h.service.callback({ code: 'c', state, bindingSecret: start.bindingSecret }))
        .resolves.toEqual({ clientKind: 'web', failed: true });
      expect(h.links).toHaveLength(0);
    }
  });

  it('a linked subject whose email now matches another account is refused and audited', async () => {
    const h = harness({ linkedUserId: 'user-2' });
    const { start, state } = await started(h);
    await expect(h.service.callback({ code: 'c', state, bindingSecret: start.bindingSecret }))
      .resolves.toEqual({ clientKind: 'web', failed: true });
    expect(h.audits.map((a) => a.action)).toEqual(['oidc_login_refused']);
  });

  it('accounts with a PIN still owe it after SSO', async () => {
    const h = harness({ totpEnabled: true });
    const { start, state } = await started(h);
    const result = await h.service.callback({ code: 'c', state, bindingSecret: start.bindingSecret });
    expect(result).toMatchObject({ outcome: { kind: 'pin', expiresIn: 300 } });
    expect(h.challenges).toHaveLength(1);
  });

  it('mobile: callback parks the sign-in, claim with the binding secret collects it once', async () => {
    const h = harness();
    const { start, state } = await started(h, 'mobile');
    await expect(h.service.claim(start.bindingSecret)).resolves.toEqual({ status: 'pending' });
    await expect(h.service.callback({ code: 'c', state, bindingSecret: null }))
      .resolves.toEqual({ clientKind: 'mobile' });
    const claim = await h.service.claim(start.bindingSecret);
    expect(claim).toMatchObject({
      status: 'ready', rememberMe: true,
      outcome: { kind: 'session', pair: { accessToken: 'access-user-1' } },
    });
    await expect(h.service.claim(start.bindingSecret)).rejects.toThrow(/could not sign you in/);
  });

  it('mobile: a refused sign-in is parked as failed for the app', async () => {
    const h = harness({ account: null });
    const { start, state } = await started(h, 'mobile');
    await expect(h.service.callback({ code: 'c', state, bindingSecret: null }))
      .resolves.toEqual({ clientKind: 'mobile', failed: true });
    await expect(h.service.claim(start.bindingSecret)).resolves.toEqual({ status: 'failed' });
  });
});
