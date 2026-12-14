# Every question the product asks the rules engine

A permission question is only as good as what it carries. A rule about a document type, an amount or
a stage can only decide a request that names them; a question that carries a factory and nothing else
will be answered "allow" by any rule that does not mention a factory, and the person sees a button or
a paper they should not.

This document is the inventory. It exists because a hard deny failed to stop an approval: the step
object had no id, so the check fell through to the old role column and never asked the engine at all,
and then the question that did reach the engine carried the stage and not the paper. Nothing was
broken in the engine; nothing was asking it the right question.

**When you add a route, find the shape here and copy it.** The four questions are:

| Question | Use it when | Carries |
| --- | --- | --- |
| `can(p, capability, siteId?)` | the question is about a screen or a capability, not a paper | factory, when one scopes it |
| `can(p, capability, siteId, paper)` | the question is about **this paper** | paper id, type, factory, amount, status, step |
| `canOnDocumentType(p, capability, typeId)` | the question is about a paper **type** | the type |
| `canOnStage(p, capability, stepId, paper)` / `stageDecision(...)` | the question is about **a stage of this paper** | the stage and the whole paper |

## What each call site asks, and what it passes

### Reads — `document-read-service.ts` (the cluster that was failing open)

Sixteen questions. Twelve were about this paper and passed only a factory, so a rule about the type,
the amount or the stage could not hide a button or a name. All twelve now pass the paper.

| Line | Question | About | Passes |
| --- | --- | --- | --- |
| 55 | `documents.viewCreator` | the creator's name on a row | the row's paper is not loaded here; a list row is masked by ownership alone |
| 73 | `visibility.pipeline` | a screen | nothing (correct: a screen capability) |
| 103 | `documents.approve` | this paper: may any action be offered at all | **paper** |
| 127 | `tracking.view` | this paper | **paper** |
| 132 | `documents.viewHandlers` | this paper | **paper** |
| 168 | `documents.editAfterSubmit` | this paper | **paper** |
| 169 | `documents.deleteDraft` | this paper | **paper** |
| 170 | `documents.forward` | this paper | **paper** |
| 171 | `approvals.reassign` | this paper | **paper** |
| 174 | `documents.cancel` | this paper | **paper** |
| 175 | `documents.purchase` | this paper | **paper** |
| 176 | `documents.exportPdf` | this paper | **paper** |
| 178 | `communication.chat` | this paper | **paper** |
| 184 | `documents.pay` | this paper | **paper** |
| 211 | `documents.exportPdf` (the export route) | this paper | **paper** |
| 261 | `security.breakGlass` | the account | nothing (correct: an emergency right, not a paper right) |

### Steps — `document-core.ts`

| Line | Question | About | Passes |
| --- | --- | --- | --- |
| 155 | `documents.create` | one paper type | **the type** (`canOnDocumentType`) |
| 217 | `documents.approve` | whether the account may act on steps at all | factory (correct: a switch on the account) |
| 224 | `documents.approve` | this stage of this paper | **the stage and the paper** (`stageDecision`), and its refusal names the rule |

A stage question must carry the paper. `canActOnStep` asks `canOnStage` with the step id and the
paper; a step without an id cannot be decided by rules and falls back to the role column, which is
how a hard deny failed to bite while everything looked fine.

### Actions — `document-actions-service.ts`

| Line | Question | About | Passes |
| --- | --- | --- | --- |
| 29 | `documents.pay` | this paper | factory; the paper is checked by the caller's scope |
| 45 | `documents.purchase` | this paper | nothing; the refusal names the rule |
| 63 | `documents.cancel` | this paper | nothing; the refusal names the rule |
| 80 | `documents.relay` | this paper | factory; the refusal names the rule |

### Visibility — `document-visibility.ts`

`canActOnStep` with the step and the paper; `canRelay` for a paper returned to accounts. Both carry
the paper through `StepContext.paper`.

### The engine itself — `domain/authorization.ts`, `domain/capabilities.ts`

`hasSiteAccess` asks `factory.access` and `visibility.otherFactories` with a factory — correct.
`canCreateType` is gone; creation is `canOnDocumentType`. `canActOnStep` keeps the two segregation
checks in code before it asks anything: not the creator, not a prior approver, and no rule reaches
them.

## Two things that surprise people

**Returning a paper performs `documents.approve` on its stage.** A return is an act on the stage, so
`returnDocument` goes through the same `stepAuthority` as `approve`. A person who writes "deny
approve" is also forbidding return, and nobody would guess that from the action's name.

**A deny is a refusal; a wildcard is an allow.** The create gate refuses an allow for
`documents.create` that names no type, and lets a deny through: read-only mode writes denies for
every write capability, including create, and a deny is not a grant.


## The automation engine

These files are on the automation branch, not on this one, so the lines are the automation owner's
and were checked against his enumeration rather than read here. They are recorded in his words,
because the value of the table is that a reader can check it.

| Call site | Question | What it decides | paper | type | factory | amount |
| --- | --- | --- | --- | --- | --- | --- |
| `automation-service.ts:64` | `admin.automations` | configures an automation | no | no | no | no |
| `automation-engine.ts:866` | `admin.automations` | stop a run | no | no | no | no |
| `automation-engine.ts:879` | `admin.automations` | replay a dead step | no | no | no | no |
| `automation-engine.ts:959` | `automation.read` | reading a paper through automation | yes | yes | yes | no (plus department) |
| `automation-engine.ts:964` | `documents.viewField` | once per field | yes | yes | yes | no (plus the field name and department) |
| `automation-engine.ts:965` | `documents.viewAmount` | the amount of a paper | yes | yes | yes | **yes** (plus department) |

Two more in the same engine:

- `automation-service.ts:378` asks `visibility.otherFactories` bare, which is right: the workflow's
  factory is checked against the account's own factories first, so the question is about reach and
  not about a paper.
- `automation-service.ts:391` asks `documents.createOnBehalf` with the type. It used to ask with
  nothing, which reported a healthy workflow as one the account may not run - a question about a
  thing that did not say which thing.

**The two `admin.automations` questions deliberately carry no paper.** Stopping a run and replaying a
dead step administer automations, not the paper the run happens to be working on; passing the paper
would let a rule about that paper's amount decide who may stop a runaway automation, which is the
wrong direction. If that ever needs to be answerable by a rule about the paper, it becomes a second
question with the paper, not a change to this one.

**Nothing else in the automation engine asks the rules engine at all.** Trigger matching, conditions,
template rendering and loop bounds are decided on data. That is true today and it is exactly the kind
of thing that stops being true when someone adds a step, so it is written here.

## The other services

Classified, so a reader does not have to re-derive it:

| Service | Questions | About | Verdict |
| --- | --- | --- | --- |
| `site-service.ts` | `sites.viewDirectory`, `admin.userRoles`, `users.suspend`, `users.resetPassword`, `security.sessions`, `users.delete`, `admin.factories` | accounts and the installation | correct without a paper: none of them is about a paper |
| `dm-service.ts` | `communication.dm`, `communication.dmCrossSite`, `communication.dmAnyone` | people and where they are | correct without a paper |
| `archive-item-service.ts` | `archive.upload`, `archive.view`, `archive.download`, `archive.delete`, `files.download`, `archive.crossSearch` | an archive record and its factory | correct: an archive record is not a paper |
| `tracking-service.ts` | `tracking.view`, `tracking.crossSite` | a screen and the account's reach | correct |
| `tracking-service.ts:280, :299, :312` | `tracking.transfer`, `tracking.reminders`, `tracking.paper` | **this paper** | **was wrong** - passed a factory only, so a rule about the type or the amount could not stop a handover. Fixed: they carry the paper now. |


## The last six services

| Service | Line | Question | About | Verdict |
| --- | --- | --- | --- | --- |
| `attachment-service.ts` | 36, 89, 99 | `files.upload`, `files.download`, `files.downloadBulk` | **this paper's attachment** | **was wrong** - a factory only, so a rule about the type or the amount could not stop a download. Fixed: carries the paper. |
| `chat-service.ts` | 42 | `communication.chat` | **this paper's conversation** | **was wrong** - fixed, carries the paper. |
| `chat-service.ts` | 34, 76 | `communication.moderate` | a person's right to moderate | correct: not about a paper. |
| `budget-service.ts` | 57, 102 | `reports.dashboards`, `admin.budgets` | screens | correct. |
| `dashboard-service.ts` | 48 | `reports.dashboards`, `reports.view.summary` | screens | correct. |
| `monitoring-service.ts` | 99 | `reports.monitoring` | a screen | correct. The question of **who appears in that screen** is a query filter, not a capability question, and is not covered by this document. |
| `eta-invoice-service.ts` | 104, 116 | `documents.etaInvoice`, `documents.etaSubmit` | **this e-invoice paper** | **was wrong** - a factory only, and the check ran before the paper was read. Fixed: the paper is read first, an unreachable paper is a 404, and the capability is asked with the paper. |
| `eta-submission-service.ts` | 48, 170 | `documents.etaSubmit`, `documents.etaInvoice` | **this e-invoice paper** | **was wrong** - same fix. |
| `eta-signing-service.ts` | 31 | `documents.etaSubmit` | **this e-invoice paper** | **was wrong** - same fix. |
| `eta-settings-service.ts` | 85, 90 | `admin.eta`, `documents.etaInvoice` | the installation's e-invoicing settings | correct: a configuration screen, not a paper. |

**Why a paper a person cannot see is a 404 and not a 403.** A 403 before the 404 does not only confirm
that this one paper exists: it confirms existence for any paper id someone tries, which turns every
endpoint that answers it into an enumeration oracle - walk the ids, learn which ones are real, and the
refusal becomes the leak. So the order everywhere is: read the paper, if it is out of reach say it does
not exist, and only then ask the capability. The forward path already worked this way; the ETA
services now do too, and a person who can see the paper but is refused by a rule gets a 403 that names
the rule.

## Still to enumerate

- Nothing unclassified: every `can()` call in `src/application` and `src/domain` is in one of the
  tables above, except the three ETA services, which are classified and deliberately not converted.
