# Security notes: outbound addresses, rate limits, installation currency

## Outbound integration addresses (OData / NAV sources)

A source address is configuration an integration administrator types, and the server then calls it
with the saved secret. Flow normally sits on the factory LAN next to the ERP, so the policy is
deliberately not "public addresses only":

- **Allowed, with a warning shown to the administrator** (on save, and on every read of the source
  list): private, loopback and single-label LAN addresses such as
  `http://nav:7048/DynamicsNAV/OData`, and plain `http`. That is where NAV lives; blocking it
  would break the integration this exists for. The warning says in words that the server will call
  inside the local network with the saved secret, and that plain http crosses the network
  unencrypted.
- **Refused outright**: anything that is not `http://` or `https://`; credentials embedded in the
  address (the secret has its own sealed field); and cloud metadata endpoints however spelled —
  `169.254.0.0/16` (including `169.254.169.254`), `100.100.100.200`, `192.0.0.192`,
  `fd00:ec2::254`, IPv6 link-local `fe80::/10`, IPv4-mapped IPv6 spellings, obfuscated IPv4
  spellings (hex/octal/single-number, which the URL parser normalises before the check), and the
  metadata hostnames (`metadata.google.internal`, `metadata.goog`, `metadata`, `instance-data`,
  `instance-data.ec2.internal`).

The address is judged when it is saved and again before every request. Before a request the
hostname is resolved and every answer is judged with the same rule, so a harmless-looking name
that resolves to a metadata address is refused. Redirects are followed by hand (at most three
hops) so each hop is judged the same way, and the saved secret is dropped when a redirect crosses
to another origin.

Connection pinning closes DNS rebinding: the hostname is resolved exactly once per hop, every
answer is judged, and the socket dials only a judged address (the agent's DNS lookup is replaced
with one that can only return judged addresses), while the Host header and TLS verification keep
the real hostname. A hostile DNS server answering differently a moment later is never asked
twice. Every outbound surface goes through the same pinned transport
(`backend/src/shared/pinned-outbound.ts`): OData/NAV sources and the signing bridge
under the LAN policy above (explicit administrator/operator configuration, audit-logged on save,
warned in words), the integration webhook dispatcher and automation HTTP action likewise, and
ETA plus the Tax Portal under a public-only policy that also refuses private/loopback answers.
Redirects are followed by hand (at most three hops), each hop resolved, judged and pinned again,
with nothing trusted carried across origins: Authorization, every custom or secret-bearing
header (only accept, accept-language and user-agent survive) and the request body are dropped
when a redirect crosses origins, including on 307/308. Responses are capped at 25 MiB while
streaming; an over-cap answer is refused by name, never truncated and parsed as whole.

Residual risk, stated plainly: an administrator who can save an integration can still point it at
a non-metadata system inside the LAN — that is the NAV use case itself, so it is allowed only as
explicit configuration, warned about and audit-logged. What no configuration can reach, even with
a compromised administrator account, is a cloud metadata endpoint, however the name resolves or
rebinds.

## Rate limits and scaling out

Every limit — global HTTP, sign-in, the stricter per-route limits, and the automation webhook
throttle — counts through one counter abstraction
(`backend/src/infrastructure/rate-limit/rate-limit-store.ts`):

- **Default (no `REDIS_URL`)**: counters in the API process's memory. Correct for the bundled
  single-container deployment; nothing extra to run.
- **`REDIS_URL=redis://…` (or `rediss://`)**: counters in that Redis, under `RATE_LIMIT_KEY_PREFIX`
  (default `flow:rl:`), so several API replicas count one limit between them. Route limits count
  under their route's name, so the sign-in limit and the global limit never share a counter.
  Increment and expiry are one Lua script, so racing replicas cannot leave a key without a TTL.
- **Redis outage**: counting falls back to the process's memory and logs one warning. A limiter
  outage must not become a full outage; the fallback keeps a per-process limit in force (weaker:
  each replica allows its own) until Redis answers again, when counting returns to it on the next
  request.

What a limit counts against matters as much as where it counts. Authenticated requests count
against the account (`backend/src/interfaces/http/rate-limit-key.ts`): the access token is verified
-- signature, issuer, audience, expiry -- before its subject becomes the key, so a forged token
cannot spend another account's budget, and a factory behind one NAT address no longer shares one
budget between everyone. Unauthenticated requests count against the address. The credential routes
(sign-in, sign-up, second factor) and the token webhooks pin the address key even when a token is
attached: their limit slows guessing from one source, and a caller must not move that budget by
presenting any valid token. nginx still applies its generous per-address ceiling (50 req/s) in
front, which bounds a single source without being the budget ordinary work feels.

Windows are fixed, not sliding, in both stores, so switching stores changes who shares a limit,
not its shape. Running several replicas still needs the rest of the scale-out work (shared
attachment storage, realtime fan-out across processes); this removes the rate-limit blocker only.

## Installation currency

`INSTALLATION_CURRENCY` (default `EGP`) is the currency a paper, budget line or invoice falls back
to when none was entered: a department with no budget line yet, a paper an inbound integration
raises without naming a currency, and the `currencySold` on ETA invoice lines. A currency entered
on the record itself is data and always wins. The one remaining literal is the default itself
(`backend/src/domain/currency.ts`); `amountEGP` in the ETA code is ETA's own schema field name,
not a setting.

One mirror remains: the web app's `DEFAULT_CURRENCY` (`web/src/shared/format.ts`) still carries
the same default for figures that arrive without a currency, because there is no bootstrap
endpoint to hand it the configured value. Changing `INSTALLATION_CURRENCY` therefore changes the
backend fallbacks above but not yet that web fallback; exposing the setting to the clients is
follow-up work.

ETA e-invoicing needs this to stay the default: ETA settles in its own currency, and a
foreign-currency line would also need `amountSold` and an exchange rate, which this build does not
send. Changing the setting on an installation that issues ETA invoices will make ETA refuse them.
