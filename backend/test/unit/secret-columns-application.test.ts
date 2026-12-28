import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  redactDefinitionSecrets,
  sealWebhookSecrets,
} from '../../src/application/automation-service/webhook-secrets.js';
import { redactSecretHeaders, REDACTED_HEADER_VALUE } from '../../src/domain/secret-headers.js';
import { IntegrationSecret, secretKeyFrom } from '../../src/infrastructure/security/integration-secret.js';
import type { AutomationDefinition } from '../../src/domain/automation-definition.js';

/**
 * The application secret readers (migration 121): no application query
 * reads a secret column directly, the webhook secret inside the
 * definition jsonb is sealed on save and redacted from DTOs, and
 * credential header values never ride back out in a DTO.
 */
const secrets = new IntegrationSecret(secretKeyFrom('unit-test-key'));
const service = { secrets } as never;

function definition(secret: string | null): AutomationDefinition {
  return {
    version: 1,
    nodes: [
      {
        id: 'hook', kind: 'action', labelEn: 'Hook', labelAr: 'Hook', x: 0, y: 0,
        config: {
          action: 'webhook', url: 'https://erp.example.com/hook', method: 'POST',
          headers: { Authorization: 'Bearer pasted', 'x-tenant': 'factory' },
          secret, body: '{}',
        },
      },
      { id: 'note', kind: 'action', labelEn: 'Note', labelAr: 'Note', x: 0, y: 0, config: { action: 'notify' } },
    ],
    edges: [],
  } as AutomationDefinition;
}

function webhookConfig(def: AutomationDefinition): { secret?: string | null; headers?: Record<string, string> } {
  return def.nodes[0]!.config as { secret?: string | null; headers?: Record<string, string> };
}

describe('webhook secret in the definition jsonb', () => {
  it('seals a plaintext secret on save; the stored value opens back', () => {
    const stored = sealWebhookSecrets(service, definition('plain-secret'), null);
    const sealed = webhookConfig(stored).secret;
    expect(sealed).toBeTruthy();
    expect(sealed).not.toContain('plain-secret');
    expect(secrets.open(sealed ?? null)).toBe('plain-secret');
  });

  it('keeps an already sealed secret and carries it over an empty re-save', () => {
    const stored = sealWebhookSecrets(service, definition('plain-secret'), null);
    const sealed = webhookConfig(stored).secret;
    expect(webhookConfig(sealWebhookSecrets(service, stored, null)).secret).toBe(sealed);
    expect(webhookConfig(sealWebhookSecrets(service, definition(null), stored)).secret).toBe(sealed);
    expect(webhookConfig(sealWebhookSecrets(service, definition(''), stored)).secret).toBe(sealed);
  });

  it('refuses a plaintext secret when no key is configured', () => {
    const noKey = { secrets: new IntegrationSecret(null) } as never;
    expect(() => sealWebhookSecrets(noKey, definition('plain-secret'), null)).toThrow(/INTEGRATION_SECRET_KEY/);
    // Headers are sealed whole now (124): plaintext headers also refuse
    // without a key, and only a credential-free board saves keyless.
    expect(() => sealWebhookSecrets(noKey, definition(null), null)).toThrow(/INTEGRATION_SECRET_KEY/);
    const bare = definition(null);
    (bare.nodes[0]!.config as { headers: unknown }).headers = {};
    expect(() => sealWebhookSecrets(noKey, bare, null)).not.toThrow();
  });

  it('redacts the secret and credential headers from the detail DTO', () => {
    const stored = sealWebhookSecrets(service, definition('plain-secret'), null);
    const dto = redactDefinitionSecrets(stored);
    expect(webhookConfig(dto).secret).toBeNull();
    expect(webhookConfig(dto).headers).toEqual({
      Authorization: REDACTED_HEADER_VALUE,
      'x-tenant': REDACTED_HEADER_VALUE,
    });
    expect(JSON.stringify(dto)).not.toContain('plain-secret');
    expect(JSON.stringify(dto)).not.toContain('pasted');
    // The stored definition is untouched by redaction.
    expect(secrets.open(webhookConfig(stored).secret ?? null)).toBe('plain-secret');
  });
});

describe('secret headers in DTOs', () => {
  it('redacts credential header names case-insensitively, keeps the rest', () => {
    expect(redactSecretHeaders({
      authorization: 'Bearer x', 'X-Api-Key': 'k', Cookie: 'c', 'content-type': 'application/json',
    })).toEqual({
      authorization: REDACTED_HEADER_VALUE,
      'X-Api-Key': REDACTED_HEADER_VALUE,
      Cookie: REDACTED_HEADER_VALUE,
      'content-type': 'application/json',
    });
    expect(redactSecretHeaders(null)).toEqual({});
    expect(redactSecretHeaders(undefined)).toEqual({});
  });
});

describe('application readers stay off the secret columns', () => {
  const readers: [string, string][] = [
    ['src/application/integration-dispatch-service/webhook-receipt-and-send.ts', 'flow_integration_token_by_hash'],
    ['src/application/integration-dispatch-service/due-dispatch.ts', 'flow_endpoint_secret_cipher'],
    ['src/application/integration-connection-service/testing-and-revocation.ts', 'flow_endpoint_secret_cipher'],
    ['src/application/integration-connection-service/mappings-and-detail.ts', 'flow_endpoint_has_secret'],
    ['src/application/odata-source-service/auth-and-source-inputs.ts', 'flow_source_secret_cipher'],
    ['src/application/odata-source-service/testing-and-module-writes.ts', 'flow_source_has_secret'],
    ['src/application/portal-service/portal-service.ts', 'flow_portal_secret_cipher'],
  ];

  it('each reader goes through its definer accessor', () => {
    for (const [file, accessor] of readers) {
      expect(readFileSync(file, 'utf8'), file).toContain(accessor);
    }
  });

  it('no application file selects a secret column or tests one for null', () => {
    for (const [file] of readers) {
      const sql = readFileSync(file, 'utf8');
      expect(sql, file).not.toMatch(/(?<!flow_\w*)\b(secret_cipher|token_hash)\s+IS\s+NOT\s+NULL/);
      expect(sql, file).not.toMatch(/SELECT[^;]*\b(e|s|t)\.(secret_cipher|token_hash)\b/);
      expect(sql, file).not.toMatch(/SELECT \* FROM (integration_endpoints|integration_sources|integration_tokens|portal_connections)/);
    }
    const portalSelect = readFileSync('src/application/portal-service/actions-and-papers.ts', 'utf8');
    expect(portalSelect).not.toMatch(/SELECT[^;]*secret_cipher/);
  });

  it('migration 121 restricts the four columns and registers the jsonb secret', () => {
    const sql = readFileSync('migrations/121_secret_columns_application.sql', 'utf8');
    for (const table of ['integration_tokens', 'integration_endpoints', 'integration_sources', 'portal_connections']) {
      expect(sql).toContain(`WHEN '${table}'`);
    }
    expect(sql).toContain('automation_versions.definition');
  });
});
