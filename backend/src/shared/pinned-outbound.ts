import { lookup } from 'node:dns/promises';
import { request as httpRequest, Agent as HttpAgent } from 'node:http';
import { request as httpsRequest, Agent as HttpsAgent } from 'node:https';
import { isIP } from 'node:net';
import { isBlockedAddress, isPrivateAddress, judgeOutboundUrl } from '../domain/outbound-url.js';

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
 * judged and pinned again. A redirect that crosses to another origin carries
 * nothing the first origin was trusted with: Authorization, every custom or
 * secret-bearing header (x-api-key, cookie, configured integration headers —
 * only a small safe allowlist survives) and the request body are all dropped,
 * including on 307/308, which would otherwise replay them verbatim.
 *
 * Responses are capped (MAX_RESPONSE_BYTES by default): a hostile or broken
 * endpoint cannot exhaust memory by streaming an unbounded body. The cap is
 * enforced while streaming, and the socket is destroyed the moment it trips.
 */

export type OutboundPolicy = 'lan' | 'public';

/** Default response-size cap: generous for a portal PDF or an OData page, fatal to a flood. */
export const MAX_RESPONSE_BYTES = 25 * 1024 * 1024;

/** The only request headers allowed to cross origins on a redirect. Everything
 *  else — Authorization, cookie, x-api-key, any configured custom header — is
 *  dropped, because a header name cannot prove it carries no secret. */
const CROSS_ORIGIN_SAFE_HEADERS = new Set(['accept', 'accept-language', 'user-agent']);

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
  /** Response-size cap in bytes (default MAX_RESPONSE_BYTES). */
  maxResponseBytes?: number;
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
      throw new OutboundRefused('This address resolves to an endpoint no source may point at');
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
  maxResponseBytes: number,
): Promise<PinnedResponse> {
  const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const req = send(url, { method: init.method, headers: init.headers, agent, ...(signal ? { signal } : {}) }, (res) => {
      const chunks: Buffer[] = [];
      let received = 0;
      res.on('data', (c: Buffer) => {
        received += c.length;
        if (received > maxResponseBytes) {
          // Refuse, do not truncate: a truncated body parsed as whole is worse
          // than a named failure. Destroying the request stops the flood.
          req.destroy();
          reject(new OutboundRefused(`The service answered with more than ${maxResponseBytes} bytes, which is refused`));
          return;
        }
        chunks.push(c);
      });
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

/** Reads a fetch-seam response under the same cap rawOnce enforces while streaming. */
async function readCapped(fetched: Response, maxResponseBytes: number): Promise<Buffer> {
  if (!fetched.body) {
    const buf = Buffer.from(await fetched.arrayBuffer());
    if (buf.length > maxResponseBytes) {
      throw new OutboundRefused(`The service answered with more than ${maxResponseBytes} bytes, which is refused`);
    }
    return buf;
  }
  const reader = fetched.body.getReader();
  const chunks: Buffer[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.length;
    if (received > maxResponseBytes) {
      await reader.cancel().catch(() => undefined);
      throw new OutboundRefused(`The service answered with more than ${maxResponseBytes} bytes, which is refused`);
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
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
  const maxResponseBytes = options.maxResponseBytes ?? MAX_RESPONSE_BYTES;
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
        const buf = await readCapped(fetched, maxResponseBytes);
        res = { status: fetched.status, ok: fetched.ok, headers: fetchedHeaders, text: buf.toString('utf8'), body: buf };
      } else {
        res = await rawOnce(url, { method, headers, ...(body === undefined ? {} : { body }) }, options.signal, agent, maxResponseBytes);
      }
    } finally {
      agent.destroy();
    }
    if (res.body.length > maxResponseBytes) {
      throw new OutboundRefused(`The service answered with more than ${maxResponseBytes} bytes, which is refused`);
    }
    const location = res.headers.location;
    if (![301, 302, 303, 307, 308].includes(res.status) || !location) return res;
    if (hop >= 3) throw new OutboundRefused('The service redirected too many times');
    const next = new URL(location, current);
    if (next.origin !== url.origin) {
      // Nothing trusted crosses: only the safe allowlist survives, and the
      // body is dropped even on 307/308 (which exist to replay it). The
      // method is kept, so a cross-origin 307 arrives bodiless rather than
      // silently becoming a different request shape than the status promised.
      headers = Object.fromEntries(
        Object.entries(headers).filter(([name]) => CROSS_ORIGIN_SAFE_HEADERS.has(name.toLowerCase())),
      );
      body = undefined;
    }
    if (res.status === 303 || ((res.status === 301 || res.status === 302) && method === 'POST')) {
      method = 'GET';
      body = undefined;
      headers = Object.fromEntries(Object.entries(headers).filter(([name]) => name.toLowerCase() !== 'content-type'));
    }
    current = next.toString();
  }
}
