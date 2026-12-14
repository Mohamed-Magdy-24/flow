# Egyptian Tax Authority e-invoicing in Flow

What this build does, what it does not do, and how each claim can be checked. Everything about ETA
below was read from ETA's own published documentation on 2026-12-14; the links are in
[Sources](#sources).

## The screen

The backend above is reachable from two screens in Flow, in English and in Arabic.

**Administration -> E-invoicing** (`/settings/e-invoicing`, capability `admin.eta`) is where a
factory's identity is entered, and it is the only place a tax rate comes from: the registration
number, the registered name, the activity code, the branch id, the serial prefix that goes in front
of the paper's number, the address, the environment (preproduction or production), the system client
id, the client secret (write-only: the screen shows whether one is stored, never the value) and the
verification link for the QR. Below them sits the table of rates this factory charges, with the form
that adds one.

**A paper -> The e-invoice on this paper** (`/documents/:id/eta`, capabilities `documents.etaInvoice`
and `documents.etaSubmit`) types the receiver and the lines exactly as they appear on the paper,
shows the document Flow would sign before anything is signed, and keeps the record of every
submission with ETA's own answer.

The screen is built to say what has not happened, because a button that looks ready and fails is
worse than a button that explains itself:

- with no client id or secret stored, both send controls are disabled and a sentence says the factory
  has none yet and that an administrator enters them on the settings screen;
- with credentials but no signing bridge, the sentence names the missing bridge instead;
- a document that is built and unsigned says it is built and checked, not signed, and that the Tax
  Authority has not seen it;
- the QR, when ETA has not yet assigned a document id, says why it is absent rather than showing a
  placeholder code;
- the submission record says "Nothing sent yet" and that nothing for this document has left Flow.

Nothing on either screen calls the Tax Authority. The submission client has never called the live
portal, because that needs the company's own client id and secret.

## The four parts

### 1. The document, built from a paper

`src/domain/eta/invoice.ts` builds the ETA invoice (document type `I`, version `1.0`) from two
inputs and nothing else:

- **the paper**: receiver identity and address, invoice date, payment terms, and the line items
  (description, item code, unit, quantity, unit price, discount);
- **the company's own configuration**: the factory's registration number (RIN), registered name,
  activity code, branch id, serial prefix and address, plus the tax code and rate that factory charges.

There is no default anywhere: a fresh installation has no issuer profile and no tax codes, and
generating an invoice is refused until an administrator enters them. The build refuses rather than
guesses when a tax type it does not implement is used (ETA's non-taxable fee types T13–T20).

Arithmetic is exact: amounts are held as integers of 1/100000, because ETA allows five decimal
places on every amount and a total that is off by a hundredth is a rejected invoice. Each line
carries `salesTotal`, `discount`, `netTotal`, the taxable items, and `total`; the document carries
`totalSalesAmount`, `totalDiscountAmount`, `netAmount`, `taxTotals`, `extraDiscountAmount`,
`totalItemsDiscountAmount` and `totalAmount`.

The document's own identity: `internalID` is the paper's Flow number once it has one, and the
paper's id before that (a draft is numbered only when it is submitted, and the reference ETA maps
back must not change between signing and submission). Flow also keeps its own UUID per document
(`eta_documents.internal_uuid`), which is what the signing request carries.

The **QR** is not part of ETA's invoice JSON. ETA's own printout carries a QR that points at a
temporary anonymous API for checking the document without a taxpayer account, and that link is built
from the UUID and long id ETA assigns on acceptance. Flow therefore reports the QR as `pending`
before submission, with the reason, and produces the payload from the ETA-assigned identifiers plus
a verification URL template the installation configures. The template is configuration because
ETA publishes the identifiers and the anonymous API but not the invoice URL pattern as a fixed
template; an installation without one gets `pending`, never a guessed link.

### 2. Validation against ETA's published structure, offline

- `eta/schema/invoice-1.0.schema.json` is a JSON Schema transcription of ETA's published structure
  for invoice v1.0, checked against ETA's own sample document in the tests.
- `src/domain/eta/checks.ts` applies ETA's published validation equations (line totals, tax
  amounts, invoice totals, id lengths, tax rate ranges, issue time not in the future, receiver
  different from issuer) before anything is signed.
- `src/domain/eta/canonical.ts` implements ETA's canonical serialization, and the unit test
  reproduces ETA's own published pair (`one-doc.json` → `one-doc-serialized.json.txt`) byte for
  byte.

**What this does not prove.** ETA publishes its structure as documentation, not as a downloadable
machine-readable schema (see `backend/eta/schema/PROVENANCE.md`), and ETA's validators that cannot
run offline — taxpayer status, national id, code tables, and signature validation — are not
reproduced here. Passing these checks means the document is well formed, not that ETA will accept
it. Only ETA can say that.

### 3. The submission client

`src/infrastructure/eta/eta-api-client.ts` speaks ETA's documented API:

- OAuth 2.0 client credentials at `POST /connect/token` with scope `InvoicingAPI`, the token cached
  until shortly before its one-hour expiry (ETA calls a new token per call an anti-pattern);
- `POST /api/v1/documentsubmissions` with the signed documents in a `documents` array;
- `202` read as accepted for processing, with `acceptedDocuments` / `rejectedDocuments` mapped back
  by `internalID`, and ETA's error object and correlation id kept.

It is switchable between preproduction and production by configuration only: the environment is
stored per factory and picks ETA's published hosts (`id.preprod...` / `api.preprod...` versus
`id.eta.gov.eg` / `api.invoicing.eta.gov.eg`). Nothing else changes.

**It has never been called on the real portal.** That needs the company's own client id and secret,
which Flow does not have. What is proved is the shape: the unit tests drive a real HTTP server that
speaks the documented contract (token request, bearer token, 202 with accepted documents, 422
duplicate, 401 refused sign-in, unreachable host) and the integration test runs the whole path
against a stand-in.

The secret is written once by an administrator, sealed with `INTEGRATION_SECRET_KEY` the same way
integration endpoint secrets are, and never returned by any route, written to the audit trail, or
included in an error message.

### 4. The signing boundary

Signing happens on the machine the company's token is plugged into, through a bridge the operator
runs there. The contract is in [eta-signing-bridge.md](eta-signing-bridge.md). Flow sends the
document and the SHA-256 of its canonical form, and stores the CAdES-BES signature exactly as it
comes back. There is no server-side certificate, no software key, and no placeholder signature: with
no bridge configured, signing is refused and submission is impossible.

## Configuration

| What | Where | Who |
| --- | --- | --- |
| Issuer identity (RIN, name, activity code, branch, address), ERP client id and secret, environment, QR verification URL template | `PUT /api/v1/eta/profile?siteId=…` | CFO, GM, Administrator |
| Tax codes and the rate this factory charges | `PUT /api/v1/eta/tax-codes?siteId=…` | CFO, GM, Administrator |
| Receiver and line items on a paper | `PUT /api/v1/documents/:id/eta` | the paper's writer while it is a draft or returned, or finance |
| Build, sign, submit | `POST /api/v1/documents/:id/eta/{generate,sign,submit}` | generate: the writer or finance; sign and submit: finance and administration |

`GET /api/v1/eta/bridge` says whether this installation can sign at all.

## What is not built

- No screen in the web app yet: the endpoints exist and are tested; the UI for entering an invoice
  and pressing sign/submit is the next step.
- Credit notes, debit notes and export invoices: the model is invoice only.
- The notification callbacks ETA can call (validation results arriving asynchronously). Flow reads
  the submission result it gets synchronously and keeps every attempt; polling or callbacks are not
  built, so a document stays `accepted` at submission time rather than tracking ETA's later
  validation verdict.
- ETA's non-taxable fee types (T13–T20), and any tax type beyond the documented percentage and
  fixed-amount treatment implemented here.
- The configuration export/import file does not carry the ETA profile, because that file is meant to
  move between installations and must never carry a secret.

## Sources

All read on 2026-12-14.

- Invoice document type v1.0, structure, required fields, signature rules:
  <https://sdk.invoicing.eta.gov.eg/documents/invoice-v1-0/>
- Document validation rules (calculation equations, validators):
  <https://sdk.invoicing.eta.gov.eg/document-validation-rules/>
- Canonical serialization for signing:
  <https://sdk.invoicing.eta.gov.eg/document-serialization-approach/>
- Signature creation steps: <https://sdk.invoicing.eta.gov.eg/signature-creation/>
- Sign-in (OAuth client credentials): <https://sdk.invoicing.eta.gov.eg/api/01-login-as-taxpayer-system/>
- Submit documents: <https://sdk.invoicing.eta.gov.eg/einvoicingapi/01-submit-documents/>
- Standard error response: <https://sdk.invoicing.eta.gov.eg/standard-error-response/>
- Environments (preproduction and production hosts, root CA for preproduction):
  <https://sdk.invoicing.eta.gov.eg/faq/>
- Integration practices (token caching, no re-submission):
  <https://sdk.invoicing.eta.gov.eg/integrationpractices/>
- Tax types and subtypes: <https://sdk.invoicing.eta.gov.eg/codes/tax-types/>
- Unit types: <https://sdk.invoicing.eta.gov.eg/codes/unit-types/>
- Printout and its QR: <https://sdk.invoicing.eta.gov.eg/einvoicingapi/10-get-document-printout/>
- Getting started (what a taxpayer must obtain): <https://sdk.invoicing.eta.gov.eg/start/>
- ETA FAQ on joining the system (decision 323 of 2022, the three conditions, penalties):
  <https://portal.eta.gov.eg/ar/alasylt-alshayt>
- ETA's obligation decisions for e-invoicing:
  <https://eta.gov.eg/ar/content/qrarat-alalzam-bmnzwmt-alfatwrt-alalktrwnyt>
- ETA on what a printed receipt must carry (UUID and QR):
  <https://eta.gov.eg/ar/node/671>
- ETA's published sample document and its serialized form:
  <https://sdk.invoicing.eta.gov.eg/files/one-doc.json>,
  <https://sdk.invoicing.eta.gov.eg/files/one-doc-serialized.json.txt>
