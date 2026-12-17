import { lookup } from 'node:dns/promises';
import { request as httpRequest, Agent as HttpAgent } from 'node:http';
import { request as httpsRequest, Agent as HttpsAgent } from 'node:https';
import { isIP } from 'node:net';
import { isBlockedAddress, isPrivateAddress, judgeOutboundUrl } from '../../domain/outbound-url.js';

/**
 * Pinned outbound HTTP: the DNS-rebinding closure.
 *
 * The hostname is resolved exactly once per hop, every answer is judged by the
 * outbound-address policy, and the socket then connects to one of those judged
 * addresses — never to a second lookup. The agent's `lookup` is replaced with
 * one that can only return the judged addresses, so even if a hostile DNS
 * server would answer differently a moment later (the classic rebinding
 * race), the connection cannot land anywhere the policy did not approve.
 * Host header and TLS servername/certificate verification still use the
 * original hostname, because the request URL is unchanged; only the dial
 * target is pinned.
 *
 * Policies:
 *  - 'lan'    — private/loopback allowed (explicit administrator configuration
 *               such as a NAV source on the factory LAN, or the signing
 *               bridge on the token machine; saving it is audit-logged and
 *               warned about). Metadata/link-local is still refused.
 *  - 'public' — private/loopback also refused (fixed public services: ETA,
 *               the Tax Portal). A name resolving inside is refused outright.
 *
 * Redirects are followed by hand (at most three hops); each hop is resolved,
 * judged and pinned again, and the Authorization header is dropped when a
 * redirect crosses to another origin.
 */

export type OutboundPolicy = 'lan' | 'public';

export interface PinnedResponse {
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  text: string;
  body: Buffer;
}

export interface PinnedOptions {
  policy: OutboundPolicy;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
  /** Seam for tests: how a hostname is resolved (once per hop). */
  resolveHost?: (hostname: string) => Promise<readonly string[]>;
  /** Test seam: replaces the socket dial after judging/pinning. Production never sets it. */
  fetchImpl?: typeof fetch;
  /** Keep one socket for a connection-bound exchange (NTLM). */
  keepAliveSingleSocket?: boolean;
}

export class OutboundRefused extends Error {}

const defaultResolve = async (hostname: string): Promise<readonly string[]> =>
  (await lookup(hostname, { all: true, verbatim: true })).map((a) => a.address);

/** Judges every resolved address; returns the pinned list or throws OutboundRefused. */
export function judgeResolvedAddresses(
  host: string,
  addresses: readonly string[],
  policy: OutboundPolicy,
): readonly string[] {
  if (addresses.length === 0) throw new OutboundRefused(`The address ${host} could not be resolved`);
  for (const address of addresses) {
    if (isBlockedAddress(address)) {
      throw new OutboundRefused('This address resolves to an endpoint no integration may point at');
    }
    if (policy === 'public' && isPrivateAddress(address)) {
      throw new OutboundRefused('This address resolves inside the local network, which this service may not call');
    }
  }
  return addresses;
}

/**
 * An agent whose DNS can only answer with the judged addresses. This is the
 * pin: the socket dials a judged IP while Host/TLS keep the real hostname.
 */
export function pinnedAgent(protocol: string, addresses: readonly string[], singleSocket = false): HttpAgent | HttpsAgent {
  const pinnedLookup = (
    _hostname: string,
    options: { all?: boolean },
    callback: (err: NodeJS.ErrnoException | null, address?: string | { address: string; family: number }[], family?: number) => void,
  ): void => {
    const entries = addresses.map((address) => ({ address, family: isIP(address) === 6 ? 6 : 4 }));
    if (options?.all) callback(null, entries);
    else callback(null, entries[0]!.address, entries[0]!.family);
  };
  const agentOptions = {
    lookup: pinnedLookup,
    ...(singleSocket ? { keepAlive: true, maxSockets: 1 } : {}),
  } as never;
  return protocol === 'https:' ? new HttpsAgent(agentOptions) : new HttpAgent(agentOptions);
}

function rawOnce(
  url: URL,
  init: { method: string; headers: Record<string, string>; body?: string },
  signal: AbortSignal | undefined,
  agent: HttpAgent | HttpsAgent,
): Promise<PinnedResponse> {
  const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const req = send(url, { method: init.method, headers: init.headers, agent, ...(signal ? { signal } : {}) }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => {
        const headers: Record<string, string> = {};
        for (const [name, value] of Object.entries(res.headers)) {
          headers[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value ?? '');
        }
        const status = res.statusCode ?? 0;
        const body = Buffer.concat(chunks);
        resolve({ status, ok: status >= 200 && status < 300, headers, text: body.toString('utf8'), body });
      });
    });
    req.on('error', reject);
    if (init.body !== undefined) req.write(init.body);
    req.end();
  });
}

/**
 * One pinned request with manual redirects. The optional `exchange` hook lets
 * a caller run a connection-bound multi-message exchange (NTLM) on the pinned
 * agent for the first hop instead of a single request.
 */
export async function pinnedRequest(
  rawUrl: string,
  options: PinnedOptions,
  exchange?: (agent: HttpAgent | HttpsAgent, url: URL) => Promise<PinnedResponse>,
): Promise<PinnedResponse> {
  const resolveHost = options.resolveHost ?? defaultResolve;
  let current = rawUrl;
  let method = options.method ?? 'GET';
  let body = options.body;
  let headers = { ...(options.headers ?? {}) };
  for (let hop = 0; ; hop += 1) {
    const verdict = judgeOutboundUrl(current);
    if (!verdict.ok) throw new OutboundRefused(verdict.reason);
    const url = verdict.url;
    const host = url.hostname.replace(/^\[|\]$/g, '');
    let addresses: readonly string[];
    if (isIP(host)) {
      addresses = judgeResolvedAddresses(host, [host], options.policy);
    } else {
      let resolved: readonly string[];
      try {
        resolved = await resolveHost(host);
      } catch {
        throw new OutboundRefused(`The address ${host} could not be resolved`);
      }
      addresses = judgeResolvedAddresses(host, resolved, options.policy);
    }
    const agent = pinnedAgent(url.protocol, addresses, options.keepAliveSingleSocket && hop === 0);
    let res: PinnedResponse;
    try {
      if (exchange && hop === 0) {
        res = await exchange(agent, url);
      } else if (options.fetchImpl) {
        const fetched = await options.fetchImpl(current, {
          method,
          headers,
          ...(body === undefined ? {} : { body }),
          ...(options.signal ? { signal: options.signal } : {}),
          redirect: 'manual',
        });
        const fetchedHeaders: Record<string, string> = {};
        fetched.headers.forEach((value, name) => { fetchedHeaders[name.toLowerCase()] = value; });
        const buf = Buffer.from(await fetched.arrayBuffer());
        res = { status: fetched.status, ok: fetched.ok, headers: fetchedHeaders, text: buf.toString('utf8'), body: buf };
      } else {
        res = await rawOnce(url, { method, headers, ...(body === undefined ? {} : { body }) }, options.signal, agent);
      }
    } finally {
      agent.destroy();
    }
    const location = res.headers.location;
    if (![301, 302, 303, 307, 308].includes(res.status) || !location) return res;
    if (hop >= 3) throw new OutboundRefused('The service redirected too many times');
    const next = new URL(location, current);
    if (next.origin !== url.origin) {
      headers = Object.fromEntries(Object.entries(headers).filter(([name]) => name.toLowerCase() !== 'authorization'));
    }
    if (res.status === 303 || ((res.status === 301 || res.status === 302) && method === 'POST')) {
      method = 'GET';
      body = undefined;
      headers = Object.fromEntries(Object.entries(headers).filter(([name]) => name.toLowerCase() !== 'content-type'));
    }
    current = next.toString();
  }
}
