import { invalid } from '../../shared/errors.js';
import type { AutomationDefinition } from '../../domain/automation-definition.js';
import { REDACTED_HEADER_VALUE } from '../../domain/secret-headers.js';
import {
  headerWriteError,
  maskAllHeaders,
  openSealedHeaders,
  sealHeadersForStorage,
  type HeaderMap,
  type HeaderSealer,
} from '../../domain/sealed-headers.js';
import type { AutomationService } from './automation-service.js';

export { openWebhookHeaders, openWebhookSecret } from './webhook-secret-access.js';

type WebhookNodeConfig = {
  action?: string;
  secret?: string | null;
  headers?: HeaderMap;
  headersCipher?: string | null;
};

function webhookConfigOf(node: AutomationDefinition['nodes'][number]): WebhookNodeConfig | null {
  const config = node.config as WebhookNodeConfig;
  return node.kind === 'action' && config.action === 'webhook' ? config : null;
}

/** The previous version's webhook config for one node, if it had one. */
function previousConfigOf(
  previous: AutomationDefinition | null,
  nodeId: string,
): WebhookNodeConfig | null {
  const node = previous?.nodes.find((n) => n.id === nodeId);
  return node ? webhookConfigOf(node) : null;
}

/**
 * The real header values behind a stored config, or null when they
 * cannot be known: a sealed map that does not open under this key.
 * Legacy (pre-124) plaintext is returned as stored so a re-save can
 * seal it; it is never returned to a DTO.
 */
function storedHeaders(sealer: HeaderSealer, config: WebhookNodeConfig): HeaderMap | null {
  if (!config.headersCipher) return { ...(config.headers ?? {}) };
  try {
    return openSealedHeaders(sealer, { cipher: config.headersCipher, stored: config.headers ?? {} }).headers;
  } catch {
    return null;
  }
}

/**
 * Resolves editor-sent headers into the map to seal. Values are
 * write-only (DTO masks every value), so a masked value means "keep
 * the previous version's value for this name" — re-save, rename
 * neighbours or drop a header without seeing a credential. A masked
 * name with no previous value is refused, never stored as the mask.
 * keepCipher: nothing changed, keep the previous cipher verbatim
 * without opening it (re-save works during key rotation).
 */
function resolveIncomingHeaders(
  sealer: HeaderSealer,
  incoming: WebhookNodeConfig,
  previous: WebhookNodeConfig | null,
): { headers: HeaderMap; keepCipher: string | null } {
  const sent = incoming.headers ?? {};
  const sentNames = Object.keys(sent);
  if (sentNames.length === 0) return { headers: {}, keepCipher: null };
  const allMasked = sentNames.every((name) => sent[name] === REDACTED_HEADER_VALUE);
  if (allMasked) {
    // A stored board re-saved as-is: keep its cipher when it opens and
    // names the same headers, or the previous version's when the names
    // still match it exactly.
    const own = incoming.headersCipher ? storedHeaders(sealer, incoming) : null;
    if (own && sameNames(own, sent)) return { headers: own, keepCipher: incoming.headersCipher ?? null };
    if (previous?.headersCipher && sameNames(previous.headers ?? {}, sent)) {
      return { headers: {}, keepCipher: previous.headersCipher };
    }
  }
  const previousValues = previous ? storedHeaders(sealer, previous) : null;
  const headers: HeaderMap = {};
  for (const [name, value] of Object.entries(sent)) {
    if (value !== REDACTED_HEADER_VALUE) {
      headers[name] = value;
    } else if (previousValues && name in previousValues) {
      headers[name] = previousValues[name]!;
    } else {
      throw invalid(
        'A masked header value has no stored value to keep; enter the header value again',
        { headers: 'masked_value' },
      );
    }
  }
  return { headers, keepCipher: null };
}

function sameNames(a: HeaderMap, b: HeaderMap): boolean {
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((name) => name in b);
}

/**
 * Seals every webhook node's secret and headers before storage
 * (migration 124, the 119/121/122 pattern inside the jsonb that
 * cannot be column-revoked): `headers` keeps masked names, the whole
 * map seals into `headersCipher`. Already-sealed values are kept
 * (re-save of a stored board); an empty secret carries the previous
 * version's over so a re-save cannot silently wipe it. Plaintext
 * with no key is refused, never stored in the clear.
 */
export function sealWebhookSecrets(
  service: AutomationService,
  definition: AutomationDefinition,
  previous: AutomationDefinition | null,
): AutomationDefinition {
  const sealer = service.secrets;
  return {
    ...definition,
    nodes: definition.nodes.map((node) => {
      const config = webhookConfigOf(node);
      if (!config) return node;
      const before = previousConfigOf(previous, node.id);
      const secret = sealSecret(sealer, config.secret ?? null, before?.secret ?? null);
      const resolved = resolveIncomingHeaders(sealer, config, before);
      let headers: HeaderMap;
      let headersCipher: string | null;
      if (resolved.keepCipher) {
        headers = maskAllHeaders(config.headers);
        headersCipher = resolved.keepCipher;
      } else {
        const writeError = headerWriteError(resolved.headers);
        if (writeError) {
          throw invalid('A webhook header name or value is not usable', { headers: writeError });
        }
        if (Object.keys(resolved.headers).length > 0 && !sealer.available) {
          throw invalid(
            'This installation has no INTEGRATION_SECRET_KEY, so webhook headers cannot be stored safely',
            { headers: 'no_key' },
          );
        }
        ({ stored: headers, cipher: headersCipher } = sealHeadersForStorage(sealer, resolved.headers));
      }
      return { ...node, config: { ...node.config, secret, headers, headersCipher } };
    }),
  };
}

function sealSecret(sealer: HeaderSealer, incoming: string | null, previous: string | null): string | null {
  if (!incoming) return previous;
  if (sealer.open(incoming) !== null) return incoming;
  if (!sealer.available) {
    throw invalid('This installation has no INTEGRATION_SECRET_KEY, so a webhook secret cannot be stored safely', { secret: 'no_key' });
  }
  return sealer.seal(incoming);
}

/**
 * The definition as a DTO: webhook secret and header cipher removed
 * and every header value masked, so no API response carries them —
 * to the workflow's editors or anyone else. The stored definition is
 * the only copy, and only the engine (system context) opens it.
 */
export function redactDefinitionSecrets(definition: AutomationDefinition): AutomationDefinition {
  return {
    ...definition,
    nodes: definition.nodes.map((node) => {
      const config = webhookConfigOf(node);
      if (!config) return node;
      return {
        ...node,
        config: {
          ...node.config,
          secret: null,
          headers: maskAllHeaders(config.headers),
          headersCipher: null,
        },
      };
    }),
  };
}
