import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  openWebhookHeaders,
  openWebhookSecret,
  redactDefinitionSecrets,
  sealWebhookSecrets,
} from '../../src/application/automation-service/webhook-secrets.js';
import { HeadersUnsealableError } from '../../src/domain/sealed-headers.js';
import { REDACTED_HEADER_VALUE } from '../../src/domain/secret-headers.js';
import { actionConfigSchema, parseDefinition, type AutomationDefinition } from '../../src/domain/automation-definition.js';
import { IntegrationSecret, secretKeyFrom } from '../../src/infrastructure/security/integration-secret.js';

/**
 * Automation webhook headers (migration 124): the whole map is sealed
 * in the definition jsonb, DTOs mask every value, a masked re-save
 * carries stored values over, and the engine accessors fail closed.
 */
const secrets = new IntegrationSecret(secretKeyFrom('unit-test-webhook-header-key'));
const service = { secrets } as never;
const plain = { Authorization: 'Bearer live-token', 'x-tenant': 'bnf' };

function definition(headers: Record<string, string>, extra: Record<string, unknown> = {}): AutomationDefinition {
  return {
    version: 1,
    nodes: [
      { id: 't', kind: 'trigger', labelEn: '', labelAr: '', x: 0, y: 0, config: { type: 'webhook' } },
      {
        id: 'hook', kind: 'action', labelEn: 'Hook', labelAr: 'Hook', x: 0, y: 0,
        config: {
          action: 'webhook', url: 'https://erp.example.com/hook', method: 'POST',
          headers, secret: null, body: '{}', ...extra,
        },
      },
      { id: 'e', kind: 'end', labelEn: '', labelAr: '', x: 0, y: 0, config: {} },
    ],
    edges: [
      { from: 't', to: 'hook', when: null },
      { from: 'hook', to: 'e', when: null },
    ],
  } as AutomationDefinition;
}

function configOf(def: AutomationDefinition): { headers: Record<string, string>; headersCipher?: string | null } {
  return def.nodes[1]!.config as { headers: Record<string, string>; headersCipher?: string | null };
}

describe('webhook headers sealing', () => {
  it('seals the whole map; storage and DTO carry masked names only', () => {
    const stored = sealWebhookSecrets(service, definition(plain), null);
    const config = configOf(stored);
    expect(config.headers).toEqual({ Authorization: REDACTED_HEADER_VALUE, 'x-tenant': REDACTED_HEADER_VALUE });
    expect(config.headersCipher).toBeTruthy();
    expect(JSON.stringify(stored)).not.toContain('live-token');
    expect(JSON.stringify(stored)).not.toContain('bnf');
    expect(openWebhookHeaders(secrets, config)).toEqual(plain);

    const dto = redactDefinitionSecrets(stored);
    expect(configOf(dto).headers).toEqual(config.headers);
    expect(configOf(dto).headersCipher).toBeNull();
    expect(JSON.stringify(dto)).not.toContain(config.headersCipher!);
    // The stored board still parses for publish and for the engine.
    expect(parseDefinition(stored).issues).toEqual([]);
    expect(actionConfigSchema.safeParse(stored.nodes[1]!.config).success).toBe(true);
  });

  it('a masked re-save carries stored values; new and dropped headers still work', () => {
    const stored = sealWebhookSecrets(service, definition(plain), null);
    const dto = redactDefinitionSecrets(stored);
    const resent = sealWebhookSecrets(service, dto, stored);
    expect(openWebhookHeaders(secrets, configOf(resent))).toEqual(plain);

    const edited = definition({ Authorization: REDACTED_HEADER_VALUE, 'x-new': 'fresh' });
    const resealed = sealWebhookSecrets(service, edited, stored);
    expect(openWebhookHeaders(secrets, configOf(resealed))).toEqual({
      Authorization: 'Bearer live-token', 'x-new': 'fresh',
    });

    const cleared = sealWebhookSecrets(service, definition({}), stored);
    expect(configOf(cleared)).toMatchObject({ headers: {}, headersCipher: null });
  });

  it('a masked value with nothing stored behind it is refused, never stored as the mask', () => {
    expect(() => sealWebhookSecrets(service, definition({ Authorization: REDACTED_HEADER_VALUE }), null))
      .toThrow(/masked header/);
    const stored = sealWebhookSecrets(service, definition(plain), null);
    expect(() => sealWebhookSecrets(service, definition({ 'x-other': REDACTED_HEADER_VALUE }), stored))
      .toThrow(/masked header/);
  });

  it('legacy plaintext headers are sealed on the next save', () => {
    const legacy = definition(plain);
    const dto = redactDefinitionSecrets(legacy);
    const resealed = sealWebhookSecrets(service, dto, legacy);
    expect(JSON.stringify(resealed)).not.toContain('live-token');
    expect(openWebhookHeaders(secrets, configOf(resealed))).toEqual(plain);
  });

  it('refuses plaintext headers with no key and header injection with one', () => {
    const noKey = { secrets: new IntegrationSecret(null) } as never;
    expect(() => sealWebhookSecrets(noKey, definition(plain), null)).toThrow(/INTEGRATION_SECRET_KEY/);
    expect(() => sealWebhookSecrets(service, definition({ 'x-a': 'v\r\nInjected: 1' }), null))
      .toThrow(/not usable/);
  });

  it('engine accessors fail closed on an unopenable cipher or secret', () => {
    const stored = sealWebhookSecrets(service, definition(plain, { secret: 'plain-secret' }), null);
    const config = configOf(stored) as { headers: Record<string, string>; headersCipher?: string | null; secret?: string };
    const wrongKey = new IntegrationSecret(secretKeyFrom('another-installation-key-0123'));
    expect(() => openWebhookHeaders(wrongKey, config)).toThrow(HeadersUnsealableError);
    expect(() => openWebhookSecret(wrongKey, config.secret)).toThrow(HeadersUnsealableError);
    expect(openWebhookSecret(secrets, config.secret)).toBe('plain-secret');
    expect(openWebhookSecret(secrets, null)).toBeNull();
    // Masked names with no cipher are a broken store, not a call to send.
    expect(() => openWebhookHeaders(secrets, { headers: { Authorization: REDACTED_HEADER_VALUE } }))
      .toThrow(HeadersUnsealableError);
    // Legacy plaintext still calls (already at rest; next save seals it).
    expect(openWebhookHeaders(secrets, { headers: plain })).toEqual(plain);
    expect(openWebhookHeaders(secrets, { headers: {} })).toEqual({});
  });

  it('migration 124 refuses plaintext header writes back into the jsonb', () => {
    const sql = readFileSync('migrations/124_automation_webhook_headers_sealing.sql', 'utf8');
    expect(sql).toContain('flow_automation_headers_no_plaintext');
    expect(sql).toContain('BEFORE INSERT OR UPDATE OF definition ON public.automation_versions');
    expect(sql).toContain('headersCipher');
  });
});
