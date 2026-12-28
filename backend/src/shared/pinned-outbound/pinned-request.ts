import { Agent as HttpAgent } from 'node:http';
import { Agent as HttpsAgent } from 'node:https';
import { isIP } from 'node:net';
import { judgeOutboundUrl } from '../../domain/outbound-url.js';
import { DestinationStatus, destinationContains, destinationLabel } from '../../domain/approved-destination.js';
import { defaultResolve, MAX_RESPONSE_BYTES, OutboundRefused, judgeResolvedAddresses, pinnedAgent, readCapped, rawOnce } from './pinned-transport.js';
import type { PinnedOptions, PinnedResponse } from './pinned-transport.js';

/**
 * One outbound call to an approved destination. Containment is judged on the
 * first URL and again on every redirect hop — same scheme, host and port,
 * path at or below the approved base path — so a redirect can never carry
 * the saved secret to another origin or a sibling path the approver never
 * saw; it is refused, not followed with headers stripped. DNS is resolved
 * once per hop, every answer judged against the destination (metadata
 * always refused; private answers only where the destination allows them),
 * and the socket dials only a judged address.
 */
export async function pinnedRequest(
  rawUrl: string,
  options: PinnedOptions,
  exchange?: (agent: HttpAgent | HttpsAgent, url: URL) => Promise<PinnedResponse>,
): Promise<PinnedResponse> {
  const destination = options.destination;
  if (!destination || destination.status !== DestinationStatus.Approved) {
    throw new OutboundRefused('This outbound destination is not approved; no call was made');
  }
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
    if (!destinationContains(destination, url)) {
      throw new OutboundRefused(
        hop === 0
          ? `This address is outside the approved destination ${destinationLabel(destination)}; no call was made`
          : `The service redirected outside the approved destination ${destinationLabel(destination)}; the redirect was not followed`,
      );
    }
    const host = url.hostname.replace(/^\[|\]$/g, '');
    let addresses: readonly string[];
    if (isIP(host)) {
      addresses = judgeResolvedAddresses(host, [host], destination);
    } else {
      let resolved: readonly string[];
      try {
        resolved = await resolveHost(host);
      } catch {
        throw new OutboundRefused(`The address ${host} could not be resolved`);
      }
      addresses = judgeResolvedAddresses(host, resolved, destination);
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
          ...(body === undefined ? {} : { body: body as BodyInit }),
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
    // The next hop is containment-judged at the top of the loop before any
    // dial; headers and body only ever travel inside the destination.
    const next = new URL(location, current);
    if (res.status === 303 || ((res.status === 301 || res.status === 302) && method === 'POST')) {
      method = 'GET';
      body = undefined;
      headers = Object.fromEntries(Object.entries(headers).filter(([name]) => name.toLowerCase() !== 'content-type'));
    }
    current = next.toString();
  }
}
