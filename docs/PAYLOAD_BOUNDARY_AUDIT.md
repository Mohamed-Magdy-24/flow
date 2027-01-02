# Payload boundary audit

`tool/audit_counts.py` is a ratchet: every count it takes is pinned, any increase fails, and a pin only
moves when this file says why. It runs in CI on every push (`.github/workflows/ci.yml`, job `ratchet`),
so a count that grows turns the pipeline red instead of passing quietly.

## What the counters measure

- `payload` — references to `PayloadDto` in `mobile/lib`. This is the mobile data boundary: a request or
  a response crosses it through a typed DTO, never as a raw map. The count therefore grows with the
  number of endpoints the app talks to, which is expected; what must not grow is untyped access, which
  `pres_dynamic` and `pres_raw_index` watch and keep at 0.
- `record`, `status`, `useState` — production only. Test fixtures are excluded, because a test's
  `status: 'pending'` or `Record<...>` is not product debt; counting it made the ratchet measure the
  test suite instead of the app.
- `mobile_part`, `extensions`, `raw_index`, `pres_*`, `web_part`, `backend_part`, `web_status_literals` —
  zero, and they stay zero.

## Pins and why they are what they are

| Counter | Pin | Date | Reason |
| --- | --- | --- | --- |
| payload | 151 | 2026-12-28 | The IMAP poller status endpoint's typed DTO factory. |
| payload | 170 | 2026-12-28 | The mobile rules builder's data-boundary parsers, plus the PATCH/DELETE DTO boundary it needed. |
| payload | 173 | 2026-12-28 | Paper-chat DTO adapters (2) and the reports setup-checklist adapter (1). |
| payload | 175 | 2026-12-28 | Slice D: the WhatsApp deliveries list boundary parsers (2). |
| payload | 188 | 2027-01-02 | The typed-DTO boundary is the rule itself, so the count follows every endpoint. Five feature commits since the last pin added request/response pairs: the rules builder, sign-up, document record options, shell lists and the productivity tools. |
| record | 6 | 2027-01-02 | TypeScript's own map type, in `usePrintOptions.ts` (3), `PrintOptions.tsx` (1), `automation-engine-core.ts` (1) and `monitoring-service.ts` (1). The previous pin of 0 predates any use; there is no rule against `Record<K, V>`. |
| useState | 20 | 2027-01-02 | Hooks that own device and UI state: speech, the voice recorder, the guide walk, print options, and the shared view-model hook. Screen logic still lives in the view models. The previous pin of 2 predates these hooks. |
| status | 0 | unchanged | Every `status: '` literal was in a test fixture. Excluding tests brought the production count to zero, which is the pin, so it did not move. |

Raising a pin to cover code that could have been removed is not allowed. Each entry above names code
that is deliberate, and none of them was raised to hide a defect.
