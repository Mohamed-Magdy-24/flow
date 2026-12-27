/**
 * The outbound-address policy for integration sources (the OData/NAV link).
 *
 * Flow is normally installed on the factory LAN, next to the ERP it reads from, so a private or
 * loopback address is the expected shape of a source — `http://nav:7048/DynamicsNAV/OData` is the
 * documented example, and blocking RFC 1918 would break the one integration this exists for. What
 * is never a legitimate source, on any deployment, is a cloud metadata endpoint: no ERP answers
 * there, and a source pointed at one can only be an attempt to make the server read credentials
 * out of its own hosting environment. So the policy is:
 *
 *   - http and https only; no credentials embedded in the address (the secret has its own field);
 *   - cloud metadata hostnames and addresses are refused outright, however they are spelled —
 *     the link-local range that carries them, the well-known metadata addresses outside it, and
 *     IPv4-mapped IPv6 spellings of the same;
 *   - private, loopback and plain-http addresses are allowed, and reported back as a warning so
 *     the administrator who saves one sees, in words, that the server will call inside the LAN.
 *
 * This module is the pure half: it judges the address as written. The pinned transport
 * (shared/pinned-outbound.ts) resolves the hostname once per hop, judges each
 * answer with `isBlockedAddress`, and dials only a judged address, so DNS rebinding cannot
 * move the connection after judging. See docs/SECURITY.md.
 */

export type OutboundUrlVerdict =
  | { readonly ok: true; readonly url: URL; readonly warning: string | null }
  | { readonly ok: false; readonly reason: string };

/** Hostnames that exist only to serve instance metadata. A trailing dot is stripped before lookup. */
const METADATA_HOSTNAMES = new Set([
  'metadata.google.internal',
  'metadata.goog',
  'metadata',
  'instance-data',
  'instance-data.ec2.internal',
]);

/** Metadata addresses that sit outside the link-local range, so the range check alone misses them. */
const METADATA_ADDRESSES = new Set([
  '100.100.100.200', // Alibaba Cloud
  '192.0.0.192', // special-purpose range some metadata services answer on
  'fd00:ec2::254', // AWS IMDS over IPv6
]);

const WARNING_PRIVATE =
  'This address is inside the local network. Flow will call it from the server, with the secret you saved: only point a source at a system you run.';
const WARNING_HTTP =
  'This address uses plain http, so the secret and the records cross the network unencrypted. Use https if the system offers it.';

/** Parses a dotted IPv4 literal into its four octets, or null when it is not one. */
function ipv4Octets(host: string): readonly number[] | null {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const value = Number(part);
    if (value > 255) return null;
    octets.push(value);
  }
  return octets;
}

/**
 * The IPv4 address inside an IPv4-mapped IPv6 literal (`::ffff:169.254.169.254`, which the URL
 * parser rewrites to `::ffff:a9fe:a9fe`), or null when the literal is not a mapped address.
 */
function mappedIpv4(host: string): string | null {
  const dotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(host);
  if (dotted) return dotted[1] as string;
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(host);
  if (!hex) return null;
  const high = parseInt(hex[1] as string, 16);
  const low = parseInt(hex[2] as string, 16);
  return `${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`;
}

/** True for an address no integration source may ever be: metadata, link-local, or unspecified. */
export function isBlockedAddress(address: string): boolean {
  const host = address.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (METADATA_ADDRESSES.has(host)) return true;
  const mapped = mappedIpv4(host);
  if (mapped) return isBlockedAddress(mapped);
  const octets = ipv4Octets(host);
  if (octets) {
    const [a, b] = octets as [number, number, number, number];
    if (a === 169 && b === 254) return true; // link-local: carries 169.254.169.254 and friends
    if (a === 0) return true; // "this host" range; 0.0.0.0 reaches the server itself
    return false;
  }
  // IPv6: link-local fe80::/10 and the unspecified address.
  if (host === '::') return true;
  const first = host.split(':')[0] ?? '';
  if (/^fe[89ab][0-9a-f]$/.test(first)) return true;
  return false;
}

/** True for an address inside the installation's own network: allowed for a LAN ERP, worth a warning. */
export function isPrivateAddress(address: string): boolean {
  const host = address.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  const mapped = mappedIpv4(host);
  if (mapped) return isPrivateAddress(mapped);
  const octets = ipv4Octets(host);
  if (octets) {
    const [a, b] = octets as [number, number, number, number];
    return (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) // carrier-grade NAT range, also used inside some LANs
    );
  }
  if (host === '::1') return true;
  const first = host.split(':')[0] ?? '';
  return /^f[cd][0-9a-f]{2}$/.test(first); // unique-local fc00::/7
}

/**
 * Judges one outbound address as written. The URL parser has already normalised obfuscated IPv4
 * spellings (hex, octal, single-number) to dotted form, so the checks below see the real address.
 */
export function judgeOutboundUrl(raw: string, opts?: {allowPrivate?: boolean}): OutboundUrlVerdict {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: 'This is not a valid address' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, reason: 'A source address must start with http:// or https://' };
  }
  if (url.username || url.password) {
    return { ok: false, reason: 'Do not put a user name or password in the address; the secret has its own field' };
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (METADATA_HOSTNAMES.has(host) || isBlockedAddress(host)) {
    return { ok: false, reason: 'This address is a cloud metadata endpoint, which no source may point at' };
  }
  const warnings: string[] = [];
  if (isPrivateAddress(host) || host === 'localhost' || (!host.includes('.') && !host.startsWith('['))) { if(!opts?.allowPrivate && !privateDestinationAllowed(host)) return {ok:false,reason:'private destination not allowlisted'}; warnings.push(WARNING_PRIVATE); } else if (!host.includes('.')) warnings.push(WARNING_PRIVATE);
  if (url.protocol === 'http:') warnings.push(WARNING_HTTP);
  return { ok: true, url, warning: warnings.length > 0 ? warnings.join(' ') : null };
}

export function privateDestinationAllowed(host:string,env:Record<string,string|undefined>=process.env):boolean{return (env.OUTBOUND_PRIVATE_ALLOWLIST??'').split(',').map(h=>h.trim().toLowerCase()).includes(host.toLowerCase());}
