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

## Still to enumerate

- The automation engine's questions in `integration-service.ts` and the workflow health check (one
  of them was fixed by its owner: it asked "may this account create on behalf" with no type).
- `site-service.ts`, `tracking-service.ts`, `archive-item-service.ts`, `dm-service.ts`: each has
  several `can()` calls that have not been classified yet.
