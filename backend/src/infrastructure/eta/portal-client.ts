/**
 * The Tax Portal, as the Portal screen reads it.
 *
 * CONTRACT — read this before trusting it live. ETA publishes an e-invoicing
 * API for taxpayer systems (client id/secret, document submission, search and
 * PDF), but no public API for signing in with a portal *user* and listing a
 * company's papers; the portal web sign-in is a browser flow. This client is
 * therefore built against the contract below, which a mock server implements
 * in the tests, and the live test (docs/INTEGRATIONS_LIVE_TEST.md) must map
 * it onto what ETA actually offers the company — most likely the published
 * document search + PDF endpoints under the company's client credentials,
 * with the portal username kept as the named account. Until that test runs,
 * the screen says so, in words, next to the sign-in.
 *
 * Contract (base = the environment's portal API host):
 *   POST /api/v1.0/portal/login        { username, password }
 *     -> 200 { accessToken, expiresInSeconds?, company: { name, taxRegistrationNumber } }
 *     -> 401 when the portal user or password is wrong
 *   GET  /api/v1.0/portal/documents?q=&type=&from=&to=&page=&pageSize=
 *     Authorization: Bearer <accessToken>
 *     -> 200 { items: [{ uuid, internalId, type, status, issueDate,
 *                         receiverName, totalAmount, currency }], total }
 *   GET  /api/v1.0/portal/documents/{uuid}/pdf
 *     Authorization: Bearer <accessToken> -> 200 application/pdf
 *   POST /api/v1.0/portal/documents/{uuid}/action   { action, reason? }
 *     Authorization: Bearer <accessToken>
 *     -> 200 { uuid, status }   action: accept | reject | cancel
 *     The same control the portal itself offers on a paper, exercised from inside Flow through
 *     the owner's own sign-in; reject and cancel carry the reason the portal records.
 *
 * The password is sent once per sign-in, held by the caller sealed, and never
 * written to a message, a log line or an error.
 */
import { pinnedRequest } from '../../shared/pinned-outbound.js';

export type PortalEnvironment = 'preproduction' | 'production';

export const PORTAL_ENDPOINTS: Readonly<Record<PortalEnvironment, string>> = {
  preproduction: 'https://api.preprod.invoicing.eta.gov.eg',
  production: 'https://api.invoicing.eta.gov.eg',
};

export interface PortalCompany {
  name: string | null;
  taxRegistrationNumber: string | null;
}

export interface PortalPaper {
  uuid: string;
  internalId: string | null;
  type: string | null;
  status: string | null;
  issueDate: string | null;
  receiverName: string | null;
  totalAmount: string | null;
  currency: string | null;
}

export type PortalAction = 'accept' | 'reject' | 'cancel';

export interface PortalSearch {
  q?: string;
  type?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

/** A refusal from the portal, with the status it really answered. */
export class PortalRefused extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface PortalClientOptions {
  /** Overrides the published hosts, for a mock server in tests. */
  readonly endpoints?: Readonly<Record<PortalEnvironment, string>>;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
  /** Seam for tests: how a hostname is resolved (once per hop), so no test resolves a real ETA host. */
  readonly resolveHost?: (hostname: string) => Promise<readonly string[]>;
}

const asString = (value: unknown): string | null =>
  typeof value === 'string' && value.length > 0 ? value : typeof value === 'number' ? String(value) : null;

export class EtaPortalClient {
  private readonly endpoints: Readonly<Record<PortalEnvironment, string>>;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch | undefined;
  private readonly resolveHost: PortalClientOptions['resolveHost'];
  private readonly customEndpoints: boolean;

  constructor(options: PortalClientOptions = {}) {
    this.endpoints = options.endpoints ?? PORTAL_ENDPOINTS;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.fetchImpl = options.fetchImpl;
    this.resolveHost = options.resolveHost;
    this.customEndpoints = options.endpoints !== undefined;
  }

  private async call(
    environment: PortalEnvironment,
    path: string,
    init: { method: string; token?: string; body?: unknown },
  ): Promise<Response> {
    let response: Response;
    try {
      const pinned = await pinnedRequest(`${this.endpoints[environment]}${path}`, {
        policy: this.customEndpoints ? 'lan' : 'public',
        method: init.method,
        headers: {
          accept: 'application/json',
          ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
        },
        ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
        signal: AbortSignal.timeout(this.timeoutMs),
        ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {}),
        ...(this.resolveHost ? { resolveHost: this.resolveHost } : {}),
      });
      response = {
        ok: pinned.ok,
        status: pinned.status,
        headers: new Headers(pinned.headers),
        text: async () => pinned.text,
        json: async () => JSON.parse(pinned.text) as unknown,
        arrayBuffer: async () => pinned.body.buffer.slice(pinned.body.byteOffset, pinned.body.byteOffset + pinned.body.byteLength) as ArrayBuffer,
      } as Response;
    } catch {
      throw new PortalRefused(0, 'The Tax Portal could not be reached');
    }
    return response;
  }

  /** Signs in as the portal user and answers with the token and the company it belongs to. */
  async login(
    environment: PortalEnvironment,
    username: string,
    password: string,
  ): Promise<{ token: string; expiresInSeconds: number; company: PortalCompany }> {
    const response = await this.call(environment, '/api/v1.0/portal/login', {
      method: 'POST',
      body: { username, password },
    });
    if (response.status === 401 || response.status === 403) {
      throw new PortalRefused(response.status, 'The Tax Portal refused this username or password');
    }
    if (!response.ok) throw new PortalRefused(response.status, `The Tax Portal answered HTTP ${response.status} to the sign-in`);
    const body = (await response.json().catch(() => null)) as {
      accessToken?: unknown;
      expiresInSeconds?: unknown;
      company?: { name?: unknown; taxRegistrationNumber?: unknown };
    } | null;
    const token = asString(body?.accessToken);
    if (!token) throw new PortalRefused(response.status, 'The Tax Portal answered the sign-in without a token');
    return {
      token,
      expiresInSeconds: typeof body?.expiresInSeconds === 'number' ? body.expiresInSeconds : 3600,
      company: {
        name: asString(body?.company?.name),
        taxRegistrationNumber: asString(body?.company?.taxRegistrationNumber),
      },
    };
  }

  async documents(
    environment: PortalEnvironment,
    token: string,
    search: PortalSearch,
  ): Promise<{ items: PortalPaper[]; total: number }> {
    const params = new URLSearchParams({ page: String(search.page), pageSize: String(search.pageSize) });
    if (search.q) params.set('q', search.q);
    if (search.type) params.set('type', search.type);
    if (search.from) params.set('from', search.from);
    if (search.to) params.set('to', search.to);
    const response = await this.call(environment, `/api/v1.0/portal/documents?${params.toString()}`, {
      method: 'GET',
      token,
    });
    if (!response.ok) {
      throw new PortalRefused(
        response.status,
        response.status === 401 ? 'The Tax Portal sign-in has expired' : `The Tax Portal answered HTTP ${response.status}`,
      );
    }
    const body = (await response.json().catch(() => null)) as { items?: unknown; total?: unknown } | null;
    const raw = Array.isArray(body?.items) ? body.items : [];
    const items = raw
      .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
      .map((x) => ({
        uuid: asString(x.uuid) ?? '',
        internalId: asString(x.internalId),
        type: asString(x.type),
        status: asString(x.status),
        issueDate: asString(x.issueDate),
        receiverName: asString(x.receiverName),
        totalAmount: asString(x.totalAmount),
        currency: asString(x.currency),
      }))
      .filter((x) => x.uuid.length > 0);
    return { items, total: typeof body?.total === 'number' ? body.total : items.length };
  }

  /** The paper as the portal prints it: PDF bytes, for opening, downloading or printing. */
  async pdf(environment: PortalEnvironment, token: string, uuid: string): Promise<Buffer> {
    const response = await this.call(environment, `/api/v1.0/portal/documents/${encodeURIComponent(uuid)}/pdf`, {
      method: 'GET',
      token,
    });
    if (!response.ok) {
      throw new PortalRefused(
        response.status,
        response.status === 404 ? 'The Tax Portal has no such paper for this company' : `The Tax Portal answered HTTP ${response.status}`,
      );
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
      throw new PortalRefused(response.status, 'The Tax Portal answered with something that is not a PDF');
    }
    return bytes;
  }

  /**
   * Controls a portal paper from inside Flow: accept it, reject it with a reason, or cancel it
   * with a reason — through the connection owner's own sign-in, exactly as the portal would.
   * Answers with the status the portal now holds for the paper.
   */
  async action(
    environment: PortalEnvironment,
    token: string,
    uuid: string,
    action: PortalAction,
    reason?: string,
  ): Promise<{ uuid: string; status: string | null }> {
    const response = await this.call(environment, `/api/v1.0/portal/documents/${encodeURIComponent(uuid)}/action`, {
      method: 'POST',
      token,
      body: { action, ...(reason ? { reason } : {}) },
    });
    if (!response.ok) {
      throw new PortalRefused(
        response.status,
        response.status === 401
          ? 'The Tax Portal sign-in has expired'
          : response.status === 404
            ? 'The Tax Portal has no such paper for this company'
            : `The Tax Portal refused to ${action} this paper (HTTP ${response.status})`,
      );
    }
    const body = (await response.json().catch(() => null)) as { uuid?: unknown; status?: unknown } | null;
    return { uuid: asString(body?.uuid) ?? uuid, status: asString(body?.status) };
  }
}
