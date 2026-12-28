# Reports and tools (batch 63)

Web: `/reports` page. Mobile: `lib/features/productivity/`. Backend:
`src/application/productivity/` + `productivity-routes.ts`.

## What works now

- **Email-to-paper** — two entrances into one pipeline
  (`email-paper-service.ts`). Paste: `POST /productivity/email-paper` with
  the raw RFC 822 message; the sender must be the signed-in account.
  Mailbox: an IMAP poller (#55, below). Subject `[CDV] title` sets the
  type; body lines `amount:`, `currency:`, `summary:`, `site:` and any
  other `key: value` map onto the type's form fields. Same Message-ID
  never creates two papers (idempotency key). Attachment files are decoded
  (base64/quoted-printable, bounded) and stored on the paper through the
  ordinary upload path; a policy refusal is reported, never silent, and a
  replay stores nothing twice.
- **Approve from notification** — `POST /notifications/:id/act`
  `{action: approve|return, version, comment?}` runs through the normal
  lifecycle service (authority, quorum, signature, version all rechecked)
  and marks the notification read. Push payloads carry
  `category: paper_approval` plus approve/return actions.
- **Offline mobile approve queue** — decisions persist in secure storage,
  flush oldest-first on reconnect, stop on network loss, report conflicts.
- **Audit export** — `GET /audit-log/export?format=csv|xlsx|pdf|json`
  (admin.audit, site-scoped, capped at 5,000 rows, formula-injection safe).
- **Reports** — `GET /reports/departments` and `/reports/people` in
  CSV/XLSX/PDF/JSON, scoped to locations the reader may see. PDF uses the
  standard font, so Arabic names are exact in CSV/XLSX and approximated in
  PDF.
- **Setup assistant** — `GET /setup-assistant` derives the checklist from
  real counts (locations, departments, users, paper types, cycles, papers,
  integrations).
- **WhatsApp** — manual `wa.me` send link works with no secrets. Automatic
  sending uses the Meta Cloud API only when the operator sets
  `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` and
  `WHATSAPP_TEMPLATE_NAME` (approved template, optional
  `WHATSAPP_TEMPLATE_LANGUAGE`); the bundled compose passes them through
  and `.env.example` documents them. `GET
  /productivity/whatsapp/status` says exactly what is missing and, once
  configured, names the template and its language. The approved
  template's body values are entered on the web tools page and the
  mobile WhatsApp screen, one per line in template order (at most ten,
  each at most 500 characters; whitespace collapsed, an empty or
  over-long value refused as `invalid_parameters` before any provider
  call, never truncated). The free-text message is only the manual
  link's text — it never becomes a template value by itself. The audit
  row records the value count, never the values.
- **Biometric login (mobile)** — gate logic, lockout and password fallback
  are implemented and tested behind a method channel
  (`com.flow.flow_mobile/biometric`).

## Mailbox poller (#55)

Off by default. The operator sets `EMAIL_IMAP_ENABLED=true` plus
`EMAIL_IMAP_HOST` / `EMAIL_IMAP_USER` / `EMAIL_IMAP_PASSWORD` in `.env`
(see `.env.example`); half a mailbox refuses to boot, naming the missing
fields. No new package: the client is Node built-ins (`node:tls`/`node:net`)
speaking LOGIN, SELECT, UID SEARCH UNSEEN, UID FETCH and UID STORE.

- TLS is required: implicit (993) by default, or `EMAIL_IMAP_TLS=starttls`
  (143, upgraded before login). `EMAIL_IMAP_TLS=none` additionally needs
  `EMAIL_IMAP_ALLOW_PLAINTEXT=true`, warns on every boot, and is for a
  local test mailbox only.
- Each poll (default 60s, advisory-lock lease so one replica polls) takes
  at most `EMAIL_IMAP_MAX_MESSAGES` (10) unseen messages, each at most
  `EMAIL_IMAP_MAX_BYTES` (1 MB, refused by size before download). A message
  is marked read only after its paper exists; anything refused stays
  unread, so fixing the cause (account created, type added) lets the next
  poll succeed. A poll that makes no progress backs off, doubling to
  30 minutes. Note the head-of-line limit: more refused messages than the
  per-poll bound, sitting oldest in the mailbox, delay newer mail until
  they are fixed or moved — the status counts make this visible.
- Sender proof differs from paste: anyone can mail a mailbox with a forged
  From, so the sender must be an active Flow account AND the receiving
  server's topmost Authentication-Results must show DMARC pass, or DKIM
  pass aligned with the From domain. `EMAIL_IMAP_REQUIRE_SENDER_AUTH=false`
  is the explicit opt-out for a mailbox reachable only from a trusted
  internal relay. `EMAIL_IMAP_DEFAULT_TYPE_CODE` /
  `EMAIL_IMAP_DEFAULT_SITE_ID` fill gaps when a message names no
  `[TYPE]` / `site:` line; the message always wins.
- The password is never logged, audited or sent to the app. Health —
  configured/enabled, last poll, last counts, last error category — is at
  `GET /productivity/email-imap/status` for integration administrators,
  shown in the email card on web Reports-and-tools and the mobile
  paper-from-email screen. Status is per-replica memory: in a
  multi-replica deployment the answering replica may not be the one
  holding the polling lease (the bundled single-host compose is exact).
- Unproven until an operator mailbox exists: no live IMAP server has been
  polled yet. Unit tests drive the protocol and poller against fakes.

## Honest gaps (need operator input or approval)

- The mailbox poller is code-complete but operator-credential-blocked for
  live proof (above); paste-a-raw-email works today with no credentials.
- WhatsApp automatic sending is unproven until real Meta credentials and an
  approved template exist; nothing is sent silently without them.
- Biometric prompt needs the native Android/iOS side (BiometricPrompt /
  LocalAuthentication, `USE_BIOMETRIC`, `NSFaceIDUsageDescription`) or
  approval to add a package such as `local_auth`; until then availability
  reports unavailable and password login is used.
- Push action buttons render only where the native push layer supports
  categories; the act endpoint itself is platform-independent.
