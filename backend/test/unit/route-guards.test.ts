import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROUTES = join(__dirname, '../../src/interfaces/http/routes');

/** The only endpoints that answer without a signed-in session. Anything new here needs a reason. */
const PUBLIC = new Set([
  'post /auth/login',
  // The second half of sign-in: the single-use challenge token from the password step is the credential.
  'post /auth/login/totp',
  'post /auth/register',
  'get /auth/registration-options',
  'post /auth/refresh',
  'post /auth/logout',
  'get /health',
  'get /ready',
  'get /ws',
  // The inbound webhook of a configured integration: the token in the path is the credential.
  'post /integrations/webhook/:token',
  // The inbound webhook of an automation: same rule, and the token is limited per minute.
  'post /automation/webhook/:token',
  // Single sign-on (#58), the other half of sign-in like /auth/login: status
  // answers only enabled/label, start is rate-limited and refuses while the
  // operator has not enabled a provider, the callback's single-use state
  // (plus the binding cookie on web) is the credential, and the claim's
  // 256-bit binding secret is the credential.
  'get /auth/oidc/status',
  'post /auth/oidc/start',
  'get /auth/oidc/callback',
  'post /auth/oidc/claim',
  // Meta's WhatsApp delivery webhook (#63): the verify token proves the
  // subscription handshake and the app-secret HMAC over the raw body
  // proves each receipt; unconfigured or unsigned calls are refused.
  'get /productivity/whatsapp/webhook',
  'post /productivity/whatsapp/webhook',
]);

describe('every route is behind the session guard unless it is on the public list', () => {
  it('finds no unguarded route outside the list', () => {
    const unguarded: string[] = [];
    for (const file of (readdirSync(ROUTES, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts'))) {
      const text = readFileSync(join(ROUTES, file), 'utf8');
      for (const m of text.matchAll(/(?:app|instance)\.(get|post|put|patch|delete)\(\s*(['`])([^'`]+)\2([^\n]*)/g)) {
        const [, verb, , path, rest] = m;
        const guarded = /guard|preHandler|authenticate/.test(rest ?? '');
        if (!guarded && !PUBLIC.has(`${verb} ${path}`)) unguarded.push(`${verb} ${path} (${file})`);
      }
    }
    expect(unguarded).toEqual([]);
  });

  it('the public list has no stale entries', () => {
    const all = new Set<string>();
    for (const file of (readdirSync(ROUTES, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts'))) {
      for (const m of readFileSync(join(ROUTES, file), 'utf8').matchAll(/(?:app|instance)\.(get|post|put|patch|delete)\(\s*(['`])([^'`]+)\2/g)) all.add(`${m[1]} ${m[3]}`);
    }
    for (const entry of PUBLIC) expect(all.has(entry), entry).toBe(true);
  });
});
