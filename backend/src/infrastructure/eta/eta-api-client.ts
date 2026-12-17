import type { EtaApiPort, EtaEnvironment, EtaSubmitInput, EtaSubmitResult } from '../../application/eta-ports.js';
import { CircuitBreakers, CircuitOpenError, isDependencyFailureStatus, type CircuitBreakerOptions } from '../../shared/circuit-breaker.js';
import { pinnedRequest } from '../../shared/pinned-outbound.js';

/**
 * ETA's eInvoicing API, as ETA documents it (sdk.invoicing.eta.gov.eg/api/, retrieved 2026-12-14).
 *
 * - Sign-in is OAuth 2.0 client credentials on the identity service: POST /connect/token with
 *   grant_type=client_credentials and the scope InvoicingAPI. A token lasts an hour and is cached
 *   until shortly before it expires; ETA names getting a new token per call an anti-pattern.
 * - A submission is POST {api}/api/v1/documentsubmissions with the signed documents in a
 *   `documents` array. A 202 means ETA took it for processing; the per-document result comes back
 *   in acceptedDocuments / rejectedDocuments, and the real validation finishes asynchronously.
 * - Errors are {error: {code, message, target}}, with the correlation id in a response header.
 *
 * The secret is passed in, used for the token request and the Basic header, and never written to a
 * message, a log line or an error. Every error string that leaves this class is scrubbed first.
 */
export const ETA_ENDPOINTS: Readonly<Record<EtaEnvironment, { identityBaseUrl: string; apiBaseUrl: string }>> = {
  preproduction: { identityBaseUrl: 'https://id.preprod.eta.gov.eg', apiBaseUrl: 'https://api.preprod.invoicing.eta.gov.eg' },
  production: { identityBaseUrl: 'https://id.eta.gov.eg', apiBaseUrl: 'https://api.invoicing.eta.gov.eg' },
};

const TOKEN_SCOPE = 'InvoicingAPI';
/** Renew this many seconds before ETA's expiry, so a slow submission never carries a dead token. */
const TOKEN_EARLY_RENEWAL_SECONDS = 60;

interface CachedToken {
  token: string;
  expiresAtMs: number;
}

export interface EtaApiClientOptions {
  /** Overrides the published endpoints, for a test server. Production use leaves this unset. */
  readonly endpoints?: Readonly<Record<EtaEnvironment, { identityBaseUrl: string; apiBaseUrl: string }>>;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
  /** Seam for tests: how a hostname is resolved (once per hop), so no test resolves a real ETA host. */
  readonly resolveHost?: (hostname: string) => Promise<readonly string[]>;
  /** Breaker tuning for ETA outages; defaults fail fast after 5 consecutive failures for 30 s. */
  readonly circuitBreaker?: CircuitBreakerOptions;
}

/** Removes a secret from anything that might be shown or stored. */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length === 0) continue;
    out = out.split(secret).join('***');
  }
  return out;
}

export class EtaApiClient implements EtaApiPort {
  private readonly endpoints: Readonly<Record<EtaEnvironment, { identityBaseUrl: string; apiBaseUrl: string }>>;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch | undefined;
  private readonly resolveHost: EtaApiClientOptions['resolveHost'];
  private readonly customEndpoints: boolean;
  private readonly tokens = new Map<string, CachedToken>();
  /** One breaker per ETA origin: the identity service and the invoicing API fail independently. */
  private readonly breakers: CircuitBreakers;

  constructor(options: EtaApiClientOptions = {}) {
    this.endpoints = options.endpoints ?? ETA_ENDPOINTS;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.fetchImpl = options.fetchImpl;
    this.resolveHost = options.resolveHost;
    this.customEndpoints = options.endpoints !== undefined;
    this.breakers = new CircuitBreakers(options.circuitBreaker);
  }

  private async token(environment: EtaEnvironment, clientId: string, clientSecret: string): Promise<string> {
    const cacheKey = `${environment}:${clientId}`;
    const cached = this.tokens.get(cacheKey);
    if (cached && cached.expiresAtMs - TOKEN_EARLY_RENEWAL_SECONDS * 1000 > Date.now()) return cached.token;

    const { identityBaseUrl } = this.endpoints[environment];
    const body = new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret, scope: TOKEN_SCOPE });
    const response = await this.request(`${identityBaseUrl}/connect/token`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        accept: 'application/json',
        // ETA documents Basic authentication with the same client id and secret; both are sent
        // because the published Postman collection sends them in the body and the API accepts either.
        authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`, 'utf8').toString('base64')}`,
      },
      body: body.toString(),
    }, [clientSecret]);

    if (!response.ok) {
      throw new Error(`ETA refused the sign-in with HTTP ${response.status}${response.errorCode ? ` (${response.errorCode})` : ''}`);
    }
    const parsed = response.json as { access_token?: unknown; expires_in?: unknown } | null;
    const accessToken = typeof parsed?.access_token === 'string' ? parsed.access_token : null;
    if (!accessToken) throw new Error('ETA answered the sign-in without an access token');
    const expiresIn = typeof parsed?.expires_in === 'number' ? parsed.expires_in : 3600;
    this.tokens.set(cacheKey, { token: accessToken, expiresAtMs: Date.now() + expiresIn * 1000 });
    return accessToken;
  }

  private async request(
    url: string,
    init: RequestInit,
    secrets: readonly string[],
  ): Promise<{ ok: boolean; status: number; json: unknown; errorCode: string | null; errorMessage: string | null; correlationId: string | null }> {
    let response: Response;
    try {
      // Through the breaker: when ETA is down, submissions fail at once with a clear message
      // instead of each paying the full timeout. A 4xx refusal still reaches the caller as
      // before and does not count against the breaker; only transport errors and 5xx/429 do.
      const pinned = await this.breakers
        .for(new URL(url).origin, 'ETA')
        .run(
          () =>
            pinnedRequest(url, {
              policy: this.customEndpoints ? 'lan' : 'public',
              method: init.method ?? 'GET',
              headers: (init.headers ?? {}) as Record<string, string>,
              ...(typeof init.body === 'string' ? { body: init.body } : {}),
              signal: AbortSignal.timeout(this.timeoutMs),
              ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {}),
              ...(this.resolveHost ? { resolveHost: this.resolveHost } : {}),
            }),
          (res) => isDependencyFailureStatus(res.status),
        );
      response = { ok: pinned.ok, status: pinned.status, headers: new Headers(pinned.headers), text: async () => pinned.text } as Response;
    } catch (error) {
      if (error instanceof CircuitOpenError) throw error;
      const reason = error instanceof Error ? error.message : 'the request failed';
      throw new Error(redactSecrets(reason, secrets));
    }
    const correlationId = response.headers.get('correlationid');
    const text = await response.text();
    let json: unknown = null;
    if (text.length > 0) {
      try {
        json = JSON.parse(text) as unknown;
      } catch {
        json = null;
      }
    }
    const error = (json as { error?: { code?: unknown; message?: unknown } } | null)?.error;
    const errorCode = typeof error?.code === 'string' ? error.code : null;
    const rawMessage = typeof error?.message === 'string' ? error.message : null;
    return {
      ok: response.ok,
      status: response.status,
      json,
      errorCode,
      errorMessage: rawMessage === null ? null : redactSecrets(rawMessage, secrets),
      correlationId,
    };
  }

  async submit(input: EtaSubmitInput): Promise<EtaSubmitResult> {
    const secrets = [input.clientSecret];
    const accessToken = await this.token(input.environment, input.clientId, input.clientSecret);
    const { apiBaseUrl } = this.endpoints[input.environment];

    const response = await this.request(
      `${apiBaseUrl}/api/v1/documentsubmissions`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'accept-language': 'en',
          authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ documents: input.documents }),
      },
      secrets,
    );

    const body = response.json as
      | {
          submissionUUID?: unknown;
          acceptedDocuments?: { internalId?: unknown; uuid?: unknown; longId?: unknown }[];
          rejectedDocuments?: { internalId?: unknown; error?: { code?: unknown; message?: unknown } }[];
        }
      | null;

    const accepted = (body?.acceptedDocuments ?? [])
      .map((d) => ({
        internalId: typeof d.internalId === 'string' ? d.internalId : '',
        uuid: typeof d.uuid === 'string' ? d.uuid : '',
        longId: typeof d.longId === 'string' ? d.longId : '',
      }))
      .filter((d) => d.internalId.length > 0 && d.uuid.length > 0);

    const rejected = (body?.rejectedDocuments ?? []).map((d) => ({
      internalId: typeof d.internalId === 'string' ? d.internalId : '',
      code: typeof d.error?.code === 'string' ? d.error.code : null,
      message: typeof d.error?.message === 'string' ? redactSecrets(d.error.message, secrets) : null,
    }));

    // A 2xx that carries no submission is not an acceptance. ETA documents a submissionUUID on every
    // accepted call, so anything else (a proxy page, an HTML error page, a truncated body) is a
    // failure that has to be written down as one rather than left looking like a submission.
    const unreadable = response.ok && typeof body?.submissionUUID !== 'string';
    const errorCode = unreadable ? 'unreadable-response' : response.errorCode;
    const errorMessage = unreadable
      ? redactSecrets(`ETA answered HTTP ${response.status} with no submission: the response could not be read`, secrets)
      : (response.errorMessage ??
        (response.ok ? null : redactSecrets(`ETA answered HTTP ${response.status} with no readable error`, secrets)));

    return {
      httpStatus: response.status,
      submissionUuid: typeof body?.submissionUUID === 'string' ? body.submissionUUID : null,
      accepted,
      rejected,
      correlationId: response.correlationId,
      errorCode,
      errorMessage,
    };
  }
}
