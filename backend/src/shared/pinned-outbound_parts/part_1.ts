import { Agent as HttpAgent } from 'node:http';
import { Agent as HttpsAgent } from 'node:https';
import { isIP } from 'node:net';
import { judgeOutboundUrl } from '../../domain/outbound-url.js';
import { defaultResolve, MAX_RESPONSE_BYTES, OutboundRefused, judgeResolvedAddresses, pinnedAgent, readCapped, rawOnce, CROSS_ORIGIN_SAFE_HEADERS } from './part_0.js';
import type { PinnedOptions, PinnedResponse } from './part_0.js';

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
    const verdict = judgeOutboundUrl(current,{allowPrivate:options.policy==='lan'});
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
        const fetchedHeaders: {[key: string]: string} = {};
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
