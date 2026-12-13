# Batch 1 design: signature, return destination, status list

Three rules that were either missing or fixed in code now belong to the cycle the CFO defines.
Everything here is implemented and covered by tests; the sections below state the model, the API
and the UI so the next batches build on the same ground.

## 1. Approver signature

### Data model

```
document_signatures
  id, document_id, step_no, revision,
  signer_id, on_behalf_of,
  mime ('image/png' | 'image/jpeg'), image (bytea), signed_at
  UNIQUE (document_id, revision, step_no)
```

The image lives in the same transaction as the approval, so a stage can never be approved without
the signature the cycle asked for. One signature per stage per revision; a document that is
returned and resubmitted starts a new revision and needs fresh signatures.

Configuration (both editable in the cycle editor):

- `workflow_steps.requires_signature` — this stage needs one.
- `document_types.requires_signature` — every approval of this type needs one.

Effective rule: type flag OR stage flag. The server checks it in `DocumentLifecycleService.approve`;
the UI only mirrors it.

`SIGNATURE_MAX_BYTES` (default 512 KB) caps the image. `domain/signature.ts` decodes the payload,
refuses anything that is not base64 PNG/JPEG bytes, and checks the magic bytes so a renamed file
cannot pass as a signature.

### API

- `POST /documents/:id/approve` body `{ version, signature?: { mime, data } }`.
  422 `validation_failed` with `fields.signature = 'required'` when the stage asks for one and none came.
- `GET /documents/:id/signatures/:stepNo?revision=` returns the image to accounts that can open the
  document (404 otherwise, so the endpoint does not confirm a document exists).
- `GET /documents/:id` gains `signatureRequired` for the stage the document waits on, and each entry
  of `steps` carries `signed` and `signed_at`.
- `GET /documents/:id/pdf` prints the signature beside the approver's name, role and decision time.

### UI

- `SignaturePad` (features/documents): draw on a canvas with mouse or finger, or upload a PNG/JPEG.
  Used inside the approve dialog; the approve button stays disabled until a signature exists when the
  stage needs one.
- The timeline gains a signature column showing the stored image.

## 2. Return destination belongs to the cycle

`workflow_steps.return_to` is `creator` (the paper goes straight back to the writer) or
`accounts_admin` (it goes to Accounts Admin, who relays it to the writer). `document-state.returnDocument`
reads the current stage's target and nothing else; the old `DIRECT_RETURN_MAX_STEP = 3` is deleted.

Status mapping stays the existing state machine: `creator` → `RETURNED`, `accounts_admin` →
`RETURNED_TO_ADMIN` (relay moves it to `RETURNED`). Migration 040 sets the old behaviour on existing
cycles (stages above 3 went through Accounts Admin) so nothing changes for documents already in flight.

A change to any stage field, including the return target and the signature flag, creates a new
workflow version: documents in review keep the cycle they started with.

## 3. Admin-defined status list

### Data model

```
document_type_statuses
  doc_type_id, code, kind, step_no, name_en, name_ar, seq
  PRIMARY KEY (doc_type_id, code), UNIQUE (doc_type_id, seq)
```

`kind` is `draft | stage | returned | returned_to_admin | at_purchasing | approved | paid | cancelled`.
`domain/document-statuses.ts` derives the list from the cycle: `DRAFT`, `STAGE_1..n`, then the states a
document can end in. A document's current status is `statusCodeOf(document)` looked up in that list.

Labels are optional: a status with no label falls back in the UI to the translation for its code
(`status.APPROVED`) or `Stage n` for a stage. That keeps the list useful before anyone renames it and
keeps the interface fully bilingual.

### API

- `GET /admin/document-types` returns each type's `statuses` in display order.
- `PUT/POST /admin/document-types` accept `statuses: [{ code, nameEn, nameAr }]` in display order.
  Every code the type has must appear exactly once; an unknown or duplicate code is a 422. A caller
  that omits the list keeps the labels already set for the statuses that survive a cycle change.
- `GET /documents/:id` returns `statuses` (ordered) and `currentStatus` (the entry the document stands at).

### UI

- Cycle editor gains a status card: each row shows the status, an English label, an Arabic label, and
  move up/down. Changing the number of stages rebuilds the list and keeps the labels already typed.
- The document page shows the type's status list as a strip with the current status highlighted, and the
  status badge uses the admin's label instead of the raw state name.

## 4. Payment roles follow the documented rule

`docs/FEATURES.md` 39 says the treasury manager or the CFO may mark an approved voucher paid, but
`ACTION_ROLES.pay` held `treasury_officer` alone and `PAYMENT_BLOCKED_ROLES` explicitly blocked the
treasury manager. The capability now lists `treasury_officer`, `treasury_manager` and `cfo`; the blanket
role ban is removed; the server and the UI both read the capability, site-scoped.

## Tests

- Unit: return routing per stage (including a first stage that goes through Accounts Admin and a fifth
  stage that goes straight back), status list defaults/labels/order and their validation, signature
  payload decoding, the payment role map.
- Integration (`signature-returns-statuses.test.ts`): a signature is required and refused without one,
  stored and served to accounts that can open the document and refused to others, per-stage requirement
  without a type-wide one, returns following the cycle in both directions, and the admin status list
  reaching every reader including its validation.

## Next batches (not started here)

- Serial numbers per type and factory with gapless sequences, and paper movement from factory to factory
  with who received it and when, delivered versus not.
- Department budget accounting: allocated, spent, consumed, remaining per document type, shown per department.
- Flow visualisation in the reference palette: papers moving stage to stage along arrows, dots assembling
  into a shape, real factory names in capitals, month/year/date/type/number/section fields, profile photos.
