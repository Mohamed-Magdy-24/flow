# What the map says, and where each part stands on main

One row per section of the business-logic map, in the map's own numbering, so a reader can put the two
side by side. Every row is about **main at 17d70112**. "Tests" means an automated test proves it and I
have not watched it in a browser; "seen" means a browser screenshot went with a report. Where a thing is
only partly true, the row says which part is missing. No row is "done" because a commit exists.

Last updated 2026-12-14, at 17d70112.

## 1. Entities and their relationships

| What the map says | State on main | Evidence / what is missing |
| --- | --- | --- |
| Factories, departments, accounts, document types, cycles, papers, stages, budgets, integrations, rules | Holds | Migrations 001 to 087 build these; I looked for an entity the map names with no table and did not find one. |
| A paper carries a type, a factory, a department, a creator and a route | Holds | `documents` holds all five; the route is `workflow_id` plus the stage rows. |
| Relationships that carry a rule (creator, approver, delegate, factory scope) | Holds | They are evaluated in `domain/authorization.ts` and `domain/capabilities.ts`, not read from joins at the edges. |

## 2. The document state machine

| What the map says | State on main | Evidence / what is missing |
| --- | --- | --- |
| Eleven legal transitions, everything else refused | Holds | `domain/document-statuses.ts` and the approval engine; `cycle-branches`, `approval-chain` and `cancel` suites. Tests only. |
| The return/resubmit path keeps one open clock | Holds | A resubmission closes the old clock and opens a new one; `returns` suite. |
| The purchasing path (`AT_PURCHASING`, then `PAID`) | Holds | `document-actions-service.ts`; see the two open defects on the payment gate in section 10. |
| A stage that requires a signature cannot be approved without one | Holds | INV-18; `signatures` suite. |

## 3. Authority

| What the map says | State on main | Evidence / what is missing |
| --- | --- | --- |
| One engine: capability, role at a site, department manager, delegation, break-glass | Holds | Every capability check reads `access_rules` through `can()`; `rules-equivalence` proves parity for every role and every seeded account. |
| One answer to "who can hold this stage" | Fixed at 88d68f1c | `application/stage-holders.ts` is the single resolution - role holders, the resolved department manager, person stage grants, active delegates, minus the creator and prior approvers - and both the submit check and the paper's own panel call it. Before that the check and the panel disagreed (DEFECT-2). |
| Named-person grants and department-manager stages | **Fixed at `17d70112`.** | Coverage and the approval action apply the same authority check. The regression test submits a paper on the strength of a named grant and approves it as that named person, while refusing self-approval. |
| Cancel and purchase are checked at the paper's factory | **Missing** | Both call `can(p, 'documents.cancel' / 'documents.purchase')` with no site resource, so a factory-scoped deny does not stop them (`document-actions-service.ts:58,85`). The buttons are hidden correctly; the action is not guarded (DEFECT-4). |
| Field-level visibility and editability | Holds | A hidden field is absent from the payload, the list, the print sheet, the CSV and the automation body; INV-10. |
| What a rule cannot do (no waiver of the creator rule, no unknown action) | Holds | INV-7 and INV-8; the creator exclusion is code, not a rule. |

## 4. How a cycle is defined, and what it can express

| What the map says | State on main | Evidence / what is missing |
| --- | --- | --- |
| Two layers: the canvas a person draws, the runtime steps the engine walks | Holds | Saving a canvas rewrites `workflow_steps` from the order the links walk, so the picture and the engine cannot disagree. |
| A stage can name a role, a resolver, an action, a return destination, a signature | Holds | `canvas-service.ts`; the cycle editor exposes all of it. |
| Conditions and branches on the route | Holds | A branch that would land on a stage nobody holds is refused at submit, resubmit and the decision that sends it there (INV-13). |
| An approval stage owned by a named account | **Missing** | `deriveSteps` skips any approval node without a role code, so a stage a person drew as one account's silently vanishes from the runtime route (DEFECT-9). The canvas does not say so. |
| The status list follows the cycle | Holds | `syncTypeStatuses` rewrites the type's statuses from the stages on every save. |

## 5. Serials and numbering

| What the map says | State on main | Evidence / what is missing |
| --- | --- | --- |
| A number per (type, factory, year), issued once inside the submit transaction | Holds | INV-5; the concurrency test submits six papers at once and gets ...-00001 to ...-00006. |
| The configured numbering prefix is what a number starts with | **Missing** | `numbering_prefix` is stored, exported, imported, compared on import - and never read when a number is built (DEFECT-7). |
| One year boundary per paper | **Missing** | Budgets use the calendar year (`date_part('year', ...)`) while the series counts its own year, so the same paper can belong to two years (DEFECT-12). Which boundary wins is his decision, not mine. |

## 6. Budgets

| What the map says | State on main | Evidence / what is missing |
| --- | --- | --- |
| A paper over its department's line is refused at submit and at every approval | Holds | Enforced inside the caller's transaction with the budget row locked, so two papers cannot both pass a line neither fits. |
| A line with 0 allocated is not a limit; the figures are derived, never stored | Holds | INV-6. |
| A paper in a different currency from its line is refused | Holds | Same suite. |
| Returned papers keep holding budget; cancelled papers release it | Holds | Same suite. |
| The spent figure counts every accepted paper | Fixed | It had been filtered on a status list that excluded `PAID`, so it read zero while papers fell into consumed; the budgets suite covers it now. Tests only, not seen in a browser. |

## 7. Automation's place in the model

| What the map says | State on main | Evidence / what is missing |
| --- | --- | --- |
| What an automation can change on a paper | Fixed at `f21e5e05` and `9b72923b` | Ordinary fields can change while the paper is open, including on `paper_submitted`. The paper keeps its type’s approval-field selection from creation; those fields can change only in draft. Signed or closed papers and fields forbidden by rules are still refused. |
| A board the server judges unrunnable is not stored | Fixed at 88d68f1c | A save that fails the structural check answers 422 with the same per-card codes publish uses and writes no version row, so the last valid definition stays (audit C1). |
| A failure notice carries the reason and the paper number | **Partly** | The paper number is in the sentence now (`automation_run_failed_paper`); the reason code is in the payload but the sentence does not say it (DEFECT-11). |
| A pending password reset must not block publishing | Fixed earlier | `mustChangePassword` moved out of publish's refusals into `health()`, so it warns instead of refusing (DEFECT-15). |
| Depth limit, one paper per step, one run per (workflow, event) | Holds | INV-14 and INV-16. |

## 8. The invariants

INV-1 to INV-22 are the map's list; INV-23 is the one its own review proposed. What changed tonight:

| Invariant | State on main |
| --- | --- |
| INV-2 (only a holder who is not the creator decides) | The same stage-authority check is used for coverage and decisions (`17d70112`). It excludes the creator and prior approvers. |
| INV-4 (never accepted into a route nobody can hold) | Coverage checks role holders, named grants and active delegates against the decision rules at the time of the check (`17d70112`). A later rule or account change can still leave a previously covered stage without a holder. |
| INV-10 (a field a writer may not set is refused at draft, edit, submit and inbound integration) | Holds; the automation write was the missing writer and is now included. |
| INV-14 (an automation acts only as its account, through the same services) | **Partly**: `set_field` runs under a paper lock with its own system-write guard. It does not use the person’s edit service or require their post-submit edit capability. |
| INV-15 (an automation reads and writes through the acting account's field rules) | The acting account’s field rules still apply. The write also checks the paper’s saved field selection, status and signature. |
| INV-17 (paid only from `APPROVED`, only a monetary voucher, only with `documents.pay`, not by an approver unless the type allows) | Holds as written; the voucher list itself is still two hard-coded type codes (DEFECT-5). |
| INV-21 (one holder per critical role, per scope) | **Warning at publish, refusal at submit**: publishing a cycle whose role has no holder warns, because a CFO may set it up before the people exist; a paper that would walk into that stage is still refused with `no_holder`. Agreed and recorded. |
| INV-23 (a retryable failure is `failed` with `next_attempt_at`; only `wait` sets `waiting`) | Holds; the runs screen shows a retrying step as waiting on the external system, and `dead` still says it gave up. |

Three things stay **warnings by design**, by decision: a role with no holder, a general decide the acting
account may not perform, and chain depth. Refusing them at publish would block real setup work.

## 9. The conflict review of the queued work

| Item | State on main |
| --- | --- |
| (a) Publish-time validation, with the three checks that cannot be guaranteed at publish time demoted | Done. Publish refuses on the definition and the installation's stable data; `mustChangePassword` is a health warning. |
| (b) The failure notice names the paper; the creator can see the run without a wider capability | The paper number is in the notice and `/automation/runs/:id/paper` checks paper visibility. The reason is still not in the notice sentence. |
| (c) Split the refused-submit reason so a paper that exists is not reported as not created | Done: `paper_submit_refused` exists with its English and Arabic sentence. |
| (d) Relabel a retryable outbound failure as waiting on the external system | Done as a label only, which is what the review asked for; no status was added. |

## 10. Where the logic is illogical, unsafe or inconsistent

| Finding | Severity in the map | State on main |
| --- | --- | --- |
| DEFECT-1 A paper raised by the only person who can hold its first stage can never be decided | Broken | **Fixed at 88d68f1c.** Refused at submit with `creator_is_only_holder` and a sentence that says to delegate the stage or ask for a second holder. Self-approval was not introduced. |
| DEFECT-2 The route check ignored stage grants and delegations | Broken | **Fixed at `88d68f1c` and `17d70112`.** Coverage and decisions now use the same check for eligible candidates. |
| DEFECT-3 An automation can rewrite a paper in review and set a field a rule forbids | Broken | **Fixed at `f21e5e05` and `9b72923b`.** Approval fields are protected after draft, ordinary `paper_submitted` writes still work, and field rules still refuse forbidden writes. |
| DEFECT-4 Cancel and purchase are checked without the factory | Wrong | **Open.** The action path calls `can()` with no site resource. What is left: pass the paper's site as the resource in `document-actions-service.ts`. |
| DEFECT-5 Payment is limited to two hard-coded type codes | Wrong | **Open.** `['CDV','PCV']` still decides who may be paid, in a product where types are configuration. |
| DEFECT-6 The creator can pay a voucher; an approver cannot | Wrong | **Partly.** A per-type `allow_self_payment` flag now decides whether a prior approver may pay (default no), which is what INV-17 says. The creator paying their own paper is still not guarded by that flag. |
| DEFECT-7 The numbering prefix is configured, exported, imported and never used | Wrong | **Open.** Nothing reads it when a number is built. |
| DEFECT-8 An inbound integration creates a paper by raw SQL, skipping every create rule | Wrong | **Open.** `integration-service.ts:957` still inserts the row itself. |
| DEFECT-9 An approval stage owned by a named account silently disappears from the route | Wrong | **Open.** `deriveSteps` skips an approval node with no role code. |
| DEFECT-10 A person grant widens a fixed-role stage but not a department-manager stage | Wrong | **Fixed at `17d70112`.** A winning named grant works for both coverage and approval; the named non-manager completes the approval in the regression test. |
| DEFECT-11 The failure notice says only the workflow's name | Wrong | **Partly.** The paper number is in the sentence; the reason is not. |
| DEFECT-12 Two different year boundaries for one paper | Odd | **Open.** Budgets use the calendar year, the series its own. |
| DEFECT-13 A returned paper holds its budget, and only its creator can let it go | Odd | **Unverified in this pass.** The budget half is by design (returned papers keep their line); the release path was not re-read. |
| DEFECT-14 A paper can be forwarded to a colleague and never taken back | Odd | **Unverified in this pass.** |
| DEFECT-15 A pending password reset blocks publishing a workflow | Odd | **Fixed at `935faf57`.** Publish filters this health warning out of its refusals. |
| DEFECT-16 Two stages held by the same role share one routing across a canvas save | Odd | **Unverified in this pass.** |

Section 11 of the map (where the code is genuinely ambiguous) is not a list of work and is not
reproduced here.

## What this document does not claim

Browser checks covered the rail, the cycle-board holder line, and saving and reopening an approval-field selection in the type editor. Other rows report what the code and automated tests show; no production installation was checked for this document.
