# Reports and tools (batch 63)

Web: `/reports` page. Mobile: `lib/features/productivity/`. Backend:
`src/application/productivity/` + `productivity-routes.ts`.

## What works now

- **Email-to-paper** — `POST /productivity/email-paper` with the raw RFC 822
  message. Sender must be the signed-in account. Subject `[CDV] title` sets
  the type; body lines `amount:`, `currency:`, `summary:`, `site:` and any
  other `key: value` land on the draft. Same Message-ID never creates two
  papers (idempotency key). Attachment names/types are recorded in the
  payload; the files themselves are not stored yet.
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
  `WHATSAPP_TEMPLATE_NAME` (approved template); `GET
  /productivity/whatsapp/status` says exactly what is missing.
- **Biometric login (mobile)** — gate logic, lockout and password fallback
  are implemented and tested behind a method channel
  (`com.flow.flow_mobile/biometric`).

## Honest gaps (need operator input or approval)

- No mailbox poller: IMAP ingestion needs mailbox credentials only the
  operator can supply; today a person/gateway posts the raw email.
- Email attachment files are not stored as paper attachments yet.
- WhatsApp automatic sending is unproven until real Meta credentials and an
  approved template exist; nothing is sent silently without them.
- Biometric prompt needs the native Android/iOS side (BiometricPrompt /
  LocalAuthentication, `USE_BIOMETRIC`, `NSFaceIDUsageDescription`) or
  approval to add a package such as `local_auth`; until then availability
  reports unavailable and password login is used.
- Push action buttons render only where the native push layer supports
  categories; the act endpoint itself is platform-independent.
