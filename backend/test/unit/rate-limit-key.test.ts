import Fastify, { type FastifyRequest } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { describe, expect, it } from 'vitest';
import { ipRateLimitKey, rateLimitKey } from '../../src/interfaces/http/rate-limit-key.js';
import { MemoryRateLimitCounter, rateLimitStoreClass } from '../../src/infrastructure/rate-limit/rate-limit-store.js';
import { TokenService } from '../../src/infrastructure/security/tokens.js';

const tokens = new TokenService('rate-limit-key-test-secret-0123456789', 900);
const verify = (token: string) => tokens.verifyAccess(token);

const req = (headers: Record<string, string> = {}, principal: { id: string } | null = null): FastifyRequest =>
  ({ headers, ip: '203.0.113.7', principal }) as unknown as FastifyRequest;

describe('rate-limit keying', () => {
  it('counts an authenticated request against the account, not the address', async () => {
    const { token } = await tokens.signAccess('user-1');
    await expect(rateLimitKey(req({ authorization: `Bearer ${token}` }), verify)).resolves.toBe('user:user-1');
  });

  it('uses the loaded principal when one is present', async () => {
    await expect(rateLimitKey(req({}, { id: 'user-2' }), verify)).resolves.toBe('user:user-2');
  });

  it('counts unauthenticated, malformed and forged-token requests against the address', async () => {
    await expect(rateLimitKey(req(), verify)).resolves.toBe('ip:203.0.113.7');
    await expect(rateLimitKey(req({ authorization: 'Bearer not-a-token' }), verify)).resolves.toBe('ip:203.0.113.7');
    await expect(rateLimitKey(req({ authorization: 'Basic abc' }), verify)).resolves.toBe('ip:203.0.113.7');
    // A token signed with another secret naming a victim must not spend the victim's budget.
    const forged = await new TokenService('a-different-secret-0123456789abcdef', 900).signAccess('victim');
    await expect(rateLimitKey(req({ authorization: `Bearer ${forged.token}` }), verify)).resolves.toBe('ip:203.0.113.7');
  });

  it('pins the address key where a route asks for it', () => {
    expect(ipRateLimitKey(req())).toBe('ip:203.0.113.7');
  });

  it('gives two accounts behind one address separate budgets, and keeps credential routes on the address', async () => {
    const app = Fastify();
    app.decorateRequest('principal', null);
    await app.register(rateLimit, {
      max: 3,
      timeWindow: '1 minute',
      store: rateLimitStoreClass(new MemoryRateLimitCounter()),
      keyGenerator: (r) => rateLimitKey(r, verify),
    });
    app.get('/me', async () => ({ ok: true }));
    app.post('/auth/login', { config: { rateLimit: { max: 2, timeWindow: '1 minute', keyGenerator: ipRateLimitKey } } }, async () => ({ ok: true }));
    await app.ready();

    const a = (await tokens.signAccess('user-a')).token;
    const b = (await tokens.signAccess('user-b')).token;
    const get = (token?: string) =>
      app.inject({ method: 'GET', url: '/me', headers: token ? { authorization: `Bearer ${token}` } : {} });
    // One address (inject's default), two accounts: A exhausts its own budget...
    for (let i = 0; i < 3; i++) expect((await get(a)).statusCode).toBe(200);
    expect((await get(a)).statusCode).toBe(429);
    // ...and B, behind the same NAT address, is untouched.
    expect((await get(b)).statusCode).toBe(200);
    // Unauthenticated traffic has the address budget of its own.
    expect((await get()).statusCode).toBe(200);

    // The credential route counts the address even with a valid token attached,
    // so presenting a token cannot move the guessing budget.
    const login = (token?: string) =>
      app.inject({ method: 'POST', url: '/auth/login', headers: token ? { authorization: `Bearer ${token}` } : {} });
    expect((await login(a)).statusCode).toBe(200);
    expect((await login(b)).statusCode).toBe(200);
    expect((await login()).statusCode).toBe(429);
    await app.close();
  });
});
