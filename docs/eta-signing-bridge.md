# The signing bridge: the contract between Flow and the operator's machine

Flow does not sign. The company's signing token sits in a USB device on a machine an operator
controls, and the private key never leaves it. So signing happens there, in a small program called
the bridge, and Flow's side of that conversation is the only thing in this repository.

This file is the contract. A bridge that speaks it can be written in any language; nothing here
assumes Node, .NET or a particular token vendor.

## What Flow sends

`POST {ETA_SIGNING_BRIDGE_URL}/sign`

Headers:

| Header | Value |
| --- | --- |
| `content-type` | `application/json` |
| `authorization` | `Bearer {ETA_SIGNING_BRIDGE_TOKEN}` |

Body:

```json
{
  "contract": "flow.eta-signing.v1",
  "internalUuid": "6f6b0d2e-6f0a-4d38-9f0f-0e9b0b6d1a11",
  "canonicalHash": "9f2c...64 hex characters",
  "environment": "preproduction",
  "document": "{\"issuer\":{...},\"invoiceLines\":[...],\"totalAmount\":1710.57}"
}
```

- `internalUuid` is Flow's own identifier for the document, so an operator can match a request to a
  paper in the application.
- `canonicalHash` is the SHA-256, hex, of the canonical serialization of `document` exactly as ETA
  defines it (`https://sdk.invoicing.eta.gov.eg/document-serialization-approach/`). Flow's
  implementation is in `src/domain/eta/canonical.ts` and is checked byte for byte against ETA's own
  published example in `test/unit/eta-canonical.test.ts`.
- `document` is the document JSON without a `signatures` member. It is the exact text the hash was
  taken from: the bridge must not re-serialize it before hashing.

## What the bridge answers

`200 OK`, `content-type: application/json`:

```json
{
  "contract": "flow.eta-signing.v1",
  "signature": "MIIG...base64 of the CAdES-BES structure",
  "certificateThumbprint": "AB:CD:EF:..."
}
```

- `signature` is the base64 of the detached CAdES-BES signature over the canonical text, in the
  format ETA publishes in *Digital Signature Format for E-Invoice System* v1.1
  (`https://www.eta.gov.eg/sites/default/files/2021-09/Digital%20Signature%20Format%20V1.1_final_0.pdf`):
  SHA-256 digest, no `eContent`, the signer certificate only, the four mandatory signed attributes.
- `certificateThumbprint` is optional. Flow stores it and shows it so an operator can see which
  certificate signed.

Any other status is a failure. Flow shows the bridge's message (with the shared token scrubbed) and
does not store a signature, does not mark the document signed, and does not submit anything.

## What the bridge must do

1. Check `contract` is `flow.eta-signing.v1`; refuse anything else.
2. Check the bearer token matches the one it was started with.
3. Recompute the canonical serialization and the SHA-256 of `document` and compare with
   `canonicalHash`. Refusing a mismatch is the bridge's job because it is the last place that can
   tell that Flow and the token disagree about the bytes.
4. Sign with the certificate on the token, and only that one.
5. Answer within the request timeout (30 seconds by default).

## What the bridge must not do

- It must not keep a copy of the document beyond the request.
- It must not log the shared token, the document, or the signature.
- It must not sign a document whose hash it has not verified.
- It must not answer with a placeholder when the token is absent. A refusal is the correct answer.

## How the operator runs it

The bridge listens on loopback on the same machine as the token, for example
`http://127.0.0.1:8787`, and Flow reaches it over the network path the operator opens (a local
install runs on the same machine; a server install needs a tunnel the operator controls). Flow is
configured with:

```
ETA_SIGNING_BRIDGE_URL=http://127.0.0.1:8787
ETA_SIGNING_BRIDGE_TOKEN=<a long random string the bridge was started with>
```

Both unset is a valid configuration: Flow then refuses to sign and says so, which is the honest
state for an installation whose token has not been set up yet.

## Why there is no fallback signer

A software key generated inside Flow would make the tests green and fail at ETA, because ETA checks
that the signing certificate belongs to the taxpayer and to an active representative
(`https://sdk.invoicing.eta.gov.eg/documents/invoice-v1-0/`, *Signature Validation*). That is why
this repository contains no signing code, no test certificate and no signature value that pretends
to be valid. The one place a signature appears in the tests is a clearly labelled marker returned by
a stand-in bridge, so the path after signing can be exercised; it is not a signature and no test
claims ETA would accept it.
