# What was asked for, and where each piece actually stands

One line per requirement, grouped by area. "Verified" means I saw it working in a real browser
(Chrome against the real API and database) and a screenshot went with the report. Everything else is
covered by automated tests only, or not built yet. Nothing is marked done on the strength of code
nobody has run.

Last updated: 2026-12-14, on branch `feat/audit-block-2` (main carries the branch walk and the first
audit block at d5c1f6b).

## Themes and settings

| Requirement | State | Evidence / gap |
| --- | --- | --- |
| The reference palette is a selectable theme, not a hardcoded one-off | Done | `web/src/design-system/tokens/themes.css` remaps the existing token names under `[data-theme='reference']`; cream, ink, teal and brick come from the screenshots he sent. |
| The previous look stays available as another theme | Done | `light` stays the default and is unchanged. |
| Theme picker in settings | Done | `ThemePicker` on the account settings page, one card per theme with a swatch. |
| Choice kept per account, not per browser | Done | `users.theme` (migration 042), returned by `GET /me`, saved through `PATCH /me`. |
| Applied app-wide | Done | A theme effect sets `data-theme` on the document root, so every screen reads the same tokens. |
| Works in Arabic and English | English verified in a browser; Arabic not yet seen | Every new label is translated in both files; the Arabic screenshot is the next thing to capture. |

## Integrations (external systems as configuration)

| Requirement | State | Evidence / gap |
| --- | --- | --- |
| An inbound webhook per integration, with a token | Done, tests only | `POST /integrations/webhook/:token`, no session, the token is the credential and is stored only as a hash. Not yet driven from a real external system. |
| A payload schema and a mapping to a type or a status change | Done, tests only | Required fields per mapping, plus a field map; `create_document` raises a paper, `change_status` moves one. |
| An idempotency key, so the same event never makes two papers | Done | Unique index on (integration, key) and a delivered check; a test posts the same event twice and finds one document. |
| An outbound webhook and HTTP action on a node | Done for the stage event | Approving a stage queues a call to every enabled outbound endpoint with the paper on it; body templates use `{{document.id}}`-style placeholders. Per-node endpoint choice is not built yet. |
| Retry with backoff, then a dead letter, replayable | Done | Backoff 30s to 1h over five attempts, then `state = dead` with the real error and the payload; replay puts it back in the queue. Tested against an unreachable host. |
| An integration log screen | Built, not yet seen in a browser | Direction, endpoint, state, attempt, latency, related paper and error, filterable, with a replay button. Needs a browser pass and screenshots. |
| Endpoint secrets stored like every other credential | Done | AES-256-GCM under `INTEGRATION_SECRET_KEY`; never returned by the API; saving a secret with no key configured is refused. |

## The flow visualisation

| Requirement | State | Evidence / gap |
| --- | --- | --- |
| An advanced flow view of a document | Done | `FlowView` on a new Flow tab of the document page. |
| Papers move along arrows stage to stage | Done | One card per stage of the document's own cycle, an arrow between cards, and a paper token on the stage the document is at now. |
| Driven by real workflow data, no mock | Done | Built from `workflowSteps`, `steps`, `currentStep` and `currentStatus` of `GET /documents/:id`; unit tested against a real payload shape. |
| Smooth motion | Done | CSS transitions on the cards and a paper token that animates in when the stage changes, with a `prefers-reduced-motion` fallback. |
| Dots that assemble into a shape | Done, needs a visual pass | A dot field behind the view assembles on mount; its count follows the number of stages. I have not judged the shape against the reference by eye yet. |
| People and stage cards visible | Done | Each card shows the role, the approver and time, and whether the stage needs a signature or returns through Accounts. |

## Document fields and factory names

| Requirement | State | Evidence / gap |
| --- | --- | --- |
| Month, year, date, type, number, section fields | Partly done | Shown on the flow view from real data (creation date, type, number, `payload.section`). Not yet fields an admin can place on the document form, and section falls back to a dash when a document has none. |
| Real factory names in CAPITALS | Partly done | The factory code is capitals on the flow view. The factory's full name is not used there yet, and other screens still show the code. |
| Profile photo upload | Exists, not re-presented | Upload, replace and remove work today on the account page and serve through `GET /users/:id/avatar`; the new theme does not restyle them yet. |

## Rules as data

| Requirement | State | Evidence / gap |
| --- | --- | --- |
| Types, cycles, fields, attachments, signatures and visibility set by finance, nothing hardcoded | Done | Cycle editor with per-stage role, action, return destination and signature flag; per-type signature rule, attachment minimum, form fields and status list. `DIRECT_RETURN_MAX_STEP` is gone. |
| Creation only through an explicit per-account grant | Done | `creatable()` reads the account's grants; the normal-user role alone creates nothing. |
| Paying approver rule | Waiting on him | `documents.pay` is treasury officer, treasury manager and CFO, as FEATURES 39 says. Whether someone who approved a stage may also pay it is his decision; I removed the old blanket ban because it contradicted that line. |

## Delivery

| Requirement | State | Evidence / gap |
| --- | --- | --- |
| Serials per type and factory, sequential and gapless | Done | Existing per-type, per-factory, per-year sequence; a new test submits six documents at once and asserts ...-00001 to ...-00006. Pull request 60. |
| Paper movement factory to factory with receipt | API and tests done; the confirm click not verified in a browser | Pull request 60. |
| Department budgets: a limit a paper is refused against | Done | Enforced at submit and again at approval, inside the caller's transaction with the budget row locked, so two simultaneous papers cannot both pass a line neither fits in. A refusal names the line, what it had left and what the paper asks for, writes those figures the way the field beside them writes them, and leaves the draft exactly as it was. An unset allocation means no limit; a paper in a different currency from its line is refused; returned papers keep holding budget and cancelled papers release it. The spent figure had been filtered on a status list that excluded PAID, so it read zero while every accepted paper fell into consumed; that is fixed. |
| CI/CD: on merge, build the backend image, the web build and the Flutter apk, publish a tagged GitHub Release with the files attached and a short changelog | Done | `release-on-merge.yml` merged in pull request 66; the first release is published at build-1.2.0-2 with the api image, the web build and the apk attached, using the repository's own token. |

## The node builder (his five-minute spec, phase 1 of 5)

| Requirement | State | Evidence / gap |
| --- | --- | --- |
| One node model for both canvases | Done | `cycle_nodes` / `cycle_edges` and `type_nodes` / `type_edges` in migration 055, with every existing cycle and document type backfilled into a canvas. |
| The cycle canvas is the paper's route through people | Done | Settings, Approval cycles. Cards for the trigger and each approval, curved links, drag, connect, rename, delete, add; saving rewrites the engine's `workflow_steps` from the order the links walk, so the picture and the engine cannot disagree. |
| The document type canvas is what the paper carries | Done | Document types, edit, Canvas view. Field groups fold into the form schema, the attachment node into the minimum attachments, the cycle link into the cycle the type walks. |
| Fields placed on the canvas | Partly done | A field group node edits its fields (key, English and Arabic labels, type, required). Stage-specific fields on an approval node are not built yet. |
| Both themes and Arabic | Done | Screenshots 20 to 25: the two boards in Studio, in Paper and in Arabic. Seeded node names are translation keys, so no English shows in the Arabic board. |
| Phases 2 to 5 | Not started | The form rendered to the requester with unlimited attachment slots, signatures and paper deadlines, notifications and per-factory permissions, print rights per node, and monitoring with import/export. |

## Rules and permissions engine (stage a: the model, the migration, the proof)

His words: a very strong rules system, "nothing gets through without a rule". The model and the
single documented order are in `docs/ACCESS_RULES.md`.

| Requirement | State | Evidence / gap |
| --- | --- | --- |
| A rule is (subject, action, resource, condition, effect) | Done, tests only | `access_rules` in migration 066, with the shape of the subject and the resource enforced by the database; `src/domain/rules/`. Nothing on a screen reads it yet. |
| One documented order: person, role, department, factory, everyone; deny at equal level; a condition beats none | Done, tested | `compareRules`, one case per line of the order in `test/unit/rules-model.test.ts`. |
| Every existing capability becomes a rule, generated by the migration, behaviour identical | Done, tested | 179 capability rules (159 role, 20 everyone), every per-person override, every paper right and every factory assignment written as rules; `flow_refresh_person_rules` and its triggers keep them true. |
| Equivalence for every existing role and action | Done, tested | `test/integration/rules-equivalence.test.ts`: every role against every capability at no factory and at each factory, every seeded account, ten override shapes, every paper right, factory and department scope, expiry. |
| Field-level control: a hidden field is absent from every payload | Done, tested | `visibleFieldKeys` and `maySeeAmount` decide the paper payload, the field list, the print sheet, the list rows the CSV is built from, and the automation body. A hidden amount leaves no `amount` key at all. |
| Factory and department scope as one mechanism | Model done, wiring not started | `factory`, `ownFactories`, `department`, `ownDepartment` and `route` resources; the equivalence test covers both today. |
| Time-bound rules and delegation | Model done, tested | `expires_at` stops a rule at the instant; a delegated authority is a rule on the delegate with its own end. |
| Every evaluation explainable, in both languages, on a screen | Model done, screen not started | `evaluateRules` returns the rules in order with the deciding one marked; `explainDecision` and `refusalOf` return codes and conditions, never prose, so the screen translates them. |
| Every route reads the rules, refusals name the rule | Done, tested | The principal carries its rules; `can()`, `holdsPaperRight()` and the scope helpers evaluate them, so every capability check and paper right reads the rules. A refusal carries `error.rule` and `error.ruleReason`. |
| The rules screen, who-can-do-what, the why panel | Done, screenshots 26 to 29 | `/settings/rules`: the rules with a hard deny as its own row, the editor, the why panel, who can do what per person and per paper, and the change log. Arabic verified in a right-to-left render. The condition builder is not in the editor yet. |
| A hard deny nobody can be allowed around | Done, tested | `hard_deny` on the rule, checked before the documented order; the database refuses a hard deny that is not a deny; the screen marks it. |
