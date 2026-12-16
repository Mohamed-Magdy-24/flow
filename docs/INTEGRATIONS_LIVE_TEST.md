# Navision and Tax Portal — live-test checklist

Everything below is built and covered against mock servers
(`backend/test/integration/acceptance-integrations.test.ts`,
`backend/test/unit/ntlm.test.ts`). Nothing has been called on a real NAV
instance or the real Tax Portal yet. This is the list that turns "built"
into "proven", in order. No step asks anyone to paste a credential into
chat: every secret is typed into Flow's own screens, where it is sealed.

## Before the first connection — answers needed from the factory

- [ ] NAV version and edition, and the server instance's **credential type**
      (Windows / NavUserPassword / AccessControlService). This decides the
      sign-in kind in Flow; guessing produces a 401 that looks like a wrong
      password.
- [ ] Is OData enabled on the instance, on which port, and is it HTTPS or
      LAN-only HTTP? If HTTPS with a self-signed certificate, fix the
      certificate first — Flow does not skip verification, by design.
- [ ] Which pages/queries are published as web services, under which names,
      and for which company? (The record set may carry its company:
      `Company('...')/Purchase_Invoice`.)
- [ ] A NAV account for Flow per person who will read the archive, with the
      permission sets that match what each person may see in NAV. The
      archive shows exactly what that account may see; Flow widens nothing.
- [ ] For ETA: eSeal certificate, taxpayer profile and ERP registration
      (client id + secrets) for preproduction first, then production;
      GS1/EGS item coding for the real items; the signing-bridge host.

## Navision (item 7 + 9)

- [ ] Create the connection under **My connections**, add a source with the
      sign-in kind the credential type dictates:
      Windows → *Windows sign-in (NTLM)* with domain if any;
      NavUserPassword → *Username + access key* (the web-service access key
      is the password, not the NAV password).
- [ ] Press **Test sign-in**. It must say it signed in and read the record
      set. The other answers name the fix: refused sign-in (kind/username/
      key), record set not there (address/company/published service),
      certificate (fix it on the NAV server), unreachable (address/firewall).
- [ ] Read one known record set and compare count and fields with NAV
      itself, including a date field (OData v3 `/Date(...)/` vs v4 ISO) and
      an amount. Set the source's archive title/date/type fields to the real
      field names.
- [ ] Open **Archive → Navision** as two different people with different NAV
      accounts and confirm each sees only what their NAV account sees.
      Share one connection and confirm the shared reader is named in the
      audit log (`browse_nav_archive`) with the owner.
- [ ] Pull once into papers (if the create mapping is used) and push one
      paper back; confirm the code NAV returns lands on the paper and a
      second pull creates no duplicate. Watch for NAV validation/posting
      side effects on write-back — a generic push is not a posting.
- [ ] Confirm the SSRF posture on the real deployment: the source address
      is LAN, the warning is understood, and no source points at a metadata
      address (refused by policy regardless).

## Egyptian Tax Authority — submission (item 7)

- [ ] Preproduction: save the factory profile and tax codes in
      Settings → E-invoicing, generate, sign through the bridge, submit one
      invoice, one credit note and one debit note.
- [ ] Confirm the asynchronous result is reconciled: a 202 is not an
      acceptance. Check accepted/rejected per document, a deliberate
      rejection (bad tax code), and cancel/reject paths.
- [ ] Measure signing throughput on the real token/HSM against invoice
      volume before promising same-day submission.
- [ ] Only then repeat on production credentials. Until preproduction
      passes, say "built", never "ETA-compliant".

## Portal screen (item 10) — contract risk, read first

ETA publishes an e-invoicing API for taxpayer **systems** (client
id/secret, submission, document search, PDF). It does not publish an API
for signing in with a portal **user**; the portal web sign-in is a browser
flow. The Portal screen is therefore built against the contract in
`backend/src/infrastructure/eta/portal-client.ts` (login → company papers
→ PDF), which a mock implements in tests, and the screen itself says it
has not been called on the real portal yet.

- [ ] Decide with the company's ETA registration what the live sign-in is:
      most likely the published document-search + PDF endpoints under the
      company's client credentials, with the portal username kept as the
      named account — or a portal-user flow if ETA offers one to this
      taxpayer. Map `EtaPortalClient` onto that; the screen, sealed
      per-person/per-company storage and audit lines do not change.
- [ ] Sign in on preproduction, confirm the company name and tax
      registration number returned are the company's, list papers, filter
      by type/date/text, open one PDF, print it, download it.
- [ ] Confirm a second person cannot read through the first person's
      connection (404), disconnect removes the sealed password, and the
      audit log shows `portal_connect`, `portal_list_papers`,
      `portal_open_pdf`.
- [ ] Remove the "stand-in portal" note from the screen
      (`portal.liveNote`, web + mobile) only after the production sign-in
      passes, and record the date here.

## Sign-off

- [ ] NAV: date, instance, credential type, who tested, record sets read.
- [ ] ETA preproduction: date, submission UUIDs, rejection path seen.
- [ ] Portal: date, which live contract was used, company confirmed.
