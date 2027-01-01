import { describe, expect, it } from 'vitest';
import { h, integrationId, sourceId, tokens } from './reference-field.js';

describe('what his Navision account can reach', () => {
  it('lists the modules the server itself publishes, read from its own description', async () => {
    const listed = await h.value.call('GET', `/navision/modules/${integrationId.value}/${sourceId.value}/reachable`, { token: tokens.cfo! });
    expect(listed.status, JSON.stringify(listed.body)).toBe(200);
    expect(listed.body.ok).toBe(true);
    expect(listed.body.modules).toEqual(['Documents', 'Purchase_Invoice', 'Vendor']);
    expect(listed.body.message).toBeNull();
  });

  it('says it cannot read them when the server cannot be reached, instead of showing an empty list', async () => {
    // Its own connection: the shared one is revoked by a later test in this suite.
    const own = await h.value.call('POST', '/integrations', {
      token: tokens.cfo!,
      body: { code: 'NAVDOWN', nameEn: 'NAV that is down', nameAr: 'نافيون متوقف', enabled: true },
    });
    expect(own.status, JSON.stringify(own.body)).toBe(201);
    const dead = await h.value.call('POST', `/integrations/${own.body.id}/sources`, {
      token: tokens.cfo!,
      body: { kind: 'odata', name: 'NAV that is down', serviceUrl: 'http://127.0.0.1:9/odata', entitySet: 'Documents', keyField: 'No', top: 10, headers: {}, secret: 'nav-service-token' },
    });
    expect(dead.status, JSON.stringify(dead.body)).toBe(201);
    const listed = await h.value.call('GET', `/navision/modules/${own.body.id}/${dead.body.id}/reachable`, { token: tokens.cfo! });
    expect(listed.status, JSON.stringify(listed.body)).toBe(200);
    expect(listed.body.ok).toBe(false);
    expect(listed.body.modules).toEqual([]);
    expect(String(listed.body.message)).toMatch(/could not be reached/i);
    // The sentence a person reads carries no socket words: no raw error, no errno, no stack.
    const sentence = String(listed.body.message);
    for (const leak of ['ECONNREFUSED', 'errno', 'Error:', '127.0.0.1', 'EAI_AGAIN', '\n    at ']) {
      expect(sentence).not.toContain(leak);
    }
  });
});
