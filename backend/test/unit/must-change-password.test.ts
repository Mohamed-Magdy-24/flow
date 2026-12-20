import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { authenticate } from '../../src/interfaces/http/auth-hooks.js';
import { registerErrorHandler } from '../../src/interfaces/http/error-handler.js';
import type { Services } from '../../src/interfaces/http/context.js';
import type { Principal } from '../../src/domain/authorization.js';

function servicesFor(principal: Principal): Services {
  return {
    pool: {} as never,
    tokens: { verifyAccess: async () => ({ userId: principal.id, jti: 'jti-test' }) },
    accessRevocations: { isRevoked: async () => false },
    users: { loadAuthenticatedPrincipal: async () => ({ principal, tokenRevoked: false }) },
  } as unknown as Services;
}

async function appFor(principal: Principal) {
  const app = Fastify();
  registerErrorHandler(app);
  const guard = authenticate(servicesFor(principal));
  app.get('/blocked', { preHandler: guard }, async () => ({ ok: true }));
  app.get('/profile', { preHandler: guard, config: { allowWhilePasswordChangeRequired: true } }, async () => ({ ok: true }));
  await app.ready();
  return app;
}

const base = { id: '11111111-1111-4111-8111-111111111111', roles: [], siteIds: [], departmentId: null, managedDepartmentIds: [], rules: [] } as const;
const headers = { authorization: 'Bearer token' };

describe('temporary password after an administrator reset', () => {
  it('blocks ordinary routes until the password is changed', async () => {
    const app = await appFor({ ...base, mustChangePassword: true });
    const res = await app.inject({ method: 'GET', url: '/blocked', headers });
    expect(res.statusCode).toBe(403);
    expect(res.json().error?.code ?? res.json().code).toBe('password_change_required');
    await app.close();
  });

  it('still lets the profile and the password change route answer', async () => {
    const app = await appFor({ ...base, mustChangePassword: true });
    const res = await app.inject({ method: 'GET', url: '/profile', headers });
    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it('does not block accounts that have no pending change', async () => {
    const app = await appFor({ ...base, mustChangePassword: false });
    const res = await app.inject({ method: 'GET', url: '/blocked', headers });
    expect(res.statusCode).toBe(200);
    await app.close();
  });
});
