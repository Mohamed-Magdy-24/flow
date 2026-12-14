# Where these ETA files came from

Everything in this folder is either copied from the Egyptian Tax Authority or written from ETA's
own published pages. Nothing here is a guess about what ETA might accept.

## `schema/invoice-1.0.schema.json`

Written field by field from ETA's published structure for invoice document type `I`, version `1.0`:

- https://sdk.invoicing.eta.gov.eg/documents/invoice-v1-0/ (retrieved 2026-12-14)
- https://sdk.invoicing.eta.gov.eg/codes/tax-types/ (tax type and subtype codes, retrieved 2026-12-14)
- https://sdk.invoicing.eta.gov.eg/codes/unit-types/ (unit type codes, retrieved 2026-12-14)

ETA publishes that structure as documentation and as a Postman collection
(https://sdk.invoicing.eta.gov.eg/files/Egyptian%20eInvoicing%20SDK.postman_collection.json,
retrieved 2026-12-14). As of 2026-12-14 ETA does **not** publish a downloadable machine-readable
JSON Schema for the invoice document: the field tables are the published contract, and the .NET SDK
that ships ETA's validators is not distributable as a schema file. So this schema is a transcription
of ETA's tables, and it is checked in the unit tests against ETA's own published sample document, so
a transcription mistake shows up as a failing test rather than as a document ETA rejects.

Two legacy values in ETA's sample are accepted by the schema because the sample uses them:
`documentTypeVersion` `0.9` (the version before signature validation was switched on) and
`itemType` `GPC` (the coding scheme name used before `EGS`/`GS1`). Flow issues `1.0` and `EGS`/`GS1`
only, and the code refuses anything else.

## `../../test/fixtures/eta/one-doc.json` and `one-doc-serialized.txt`

Copied byte for byte from ETA:

- https://sdk.invoicing.eta.gov.eg/files/one-doc.json
- https://sdk.invoicing.eta.gov.eg/files/one-doc-serialized.json.txt

Both retrieved 2026-12-14. They are ETA's own worked example of the canonical serialization used for
signing (https://sdk.invoicing.eta.gov.eg/document-serialization-approach/), and the unit tests
compare Flow's serializer against them exactly, byte for byte.
