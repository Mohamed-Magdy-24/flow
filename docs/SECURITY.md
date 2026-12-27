# Security notes: outbound addresses, rate limits, installation currency

## Outbound integration addresses (the destination registry)

Every address Flow calls is an **approved destination**: one scheme + host + port + base path.
There is no LAN/public policy flag and no environment allowlist. The pinned transport
(`backend/src/shared/pinned-outbound.ts`) accepts only a destination object, and containment is
judged on the first URL and on every redirect hop — same scheme, host and port, path at or below
the approved base path on a segment boundary. A redirect outside the destination is refused, not
followed with headers stripped, so a saved secret can never be carried to another origin or a
sibling path. DNS is resolved once per hop, every answer judged, and the socket dials only a
judged address (Host header and TLS verification keep the real hostname), so rebinding cannot
move the connection after judging. Responses are capped at 25 MiB while streaming.

Three kinds of destination reach the transport, and the kind says who approved it:

- **Registry** (`outbound_destinations`, migration 114): user-configured addresses — OData/NAV
  sources, integration endpoints, automation webhooks. Saving one registers it **pending**; an
  integration administrator approves or revokes it through `/api/v1/outbound-destinations`
  (audited with the exact destination). Pending and revoked mean **zero outbound calls**: source
  tests/pulls/write-backs refuse, queued endpoint dispatch is held queued (no attempt burned),
  and an automation webhook step fails without dialing. Addresses configured before the registry
  existed were backfilled as pending, so they wait for one explicit approval. `allow_private`
  records the approver's choice: a LAN NAV destination may resolve inside the network, while a
  public name that starts resolving privately is refused at dial time. The longest matching
  destination governs, so revoking a narrow row cannot be bypassed through a wider approval.
- **Operator**: addresses in the installation's own configuration (the ETA signing bridge, the
  alert webhook, overridden ETA endpoints). Configuring the server is the approval; they may live
  on the LAN, and containment still pins every call and redirect.
- **Public**: ETA's published endpoints, FCM, and per-subscription Web Push endpoints. Https and
  public DNS answers only.

Refused for every kind, however spelled: non-http(s) schemes, credentials embedded in the
address, and cloud metadata endpoints — `169.254.0.0/16`, `100.100.100.200`, `192.0.0.192`,
`fd00:ec2::254`, IPv6 link-local `fe80::/10`, IPv4-mapped spellings, obfuscated IPv4 spellings
(the URL parser normalises them before the check), and the metadata hostnames
(`metadata.google.internal`, `metadata.goog`, `metadata`, `instance-data`,
`instance-data.ec2.internal`). OData record-set names (`entitySet`, mapping `targetEntitySet`)
are held to one pattern, so a push target cannot smuggle `../` or a second path under an
approved destination.

Residual risk, stated plainly: an administrator who approves a destination can approve a
non-metadata system inside the LAN — that is the NAV use case itself, now an explicit, audited
approval of one exact address rather than a side effect of saving a source. What no approval can
reach is a cloud metadata endpoint, however the name resolves or rebinds.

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
