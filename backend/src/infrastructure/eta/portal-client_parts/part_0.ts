import { pinnedRequest } from '../../../shared/pinned-outbound.js';
import { PortalRefused, asString } from './part_1.js';
import type { PortalClientOptions, PortalCompany, PortalAction, PortalSearch, PortalPaper } from './part_1.js';

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export class EtaPortalClient {
 readonly endpoints: Readonly<Record<PortalEnvironment, string>>;
 readonly timeoutMs: number;
 readonly fetchImpl: typeof fetch | undefined;
 readonly resolveHost: PortalClientOptions['resolveHost'];
 readonly customEndpoints: boolean;
constructor(options: PortalClientOptions = {}) {
    this.endpoints = options.endpoints ?? PORTAL_ENDPOINTS;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.fetchImpl = options.fetchImpl;
    this.resolveHost = options.resolveHost;
    this.customEndpoints = options.endpoints !== undefined;
  }
 async call(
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
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export interface EtaPortalClient {
  documents(environment: PortalEnvironment, token: string, search: PortalSearch): Promise<{ items: PortalPaper[]; total: number }>;
}

const __proto_EtaPortalClient_documents: EtaPortalClient['documents'] = async function(this: EtaPortalClient, environment: PortalEnvironment, token: string, search: PortalSearch) {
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
  };
try { EtaPortalClient.prototype.documents = __proto_EtaPortalClient_documents; } catch { queueMicrotask(() => { EtaPortalClient.prototype.documents = __proto_EtaPortalClient_documents; }); }

export type PortalEnvironment = 'preproduction' | 'production';

export const PORTAL_ENDPOINTS: Readonly<Record<PortalEnvironment, string>> = {
  preproduction: 'https://api.preprod.invoicing.eta.gov.eg',
  production: 'https://api.invoicing.eta.gov.eg',
};
