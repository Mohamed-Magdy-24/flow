# Automation engine: design

Status: design for review, no code written yet. This document is the shape the engine is built to.
Three migrations, `080_automation_engine.sql`, `081_automation_run_cancelled_by.sql` and `082_automation_actions_in_catalogue.sql`, plus `083` for the dropped-field record. 079 belongs to the Administrator's dashboards on main, so nothing above 078 is assumed free without re-reading main first.

## 1. What it is and where it sits

An automation is a graph of nodes a person builds on a canvas: one trigger, conditions, actions,
branches, loops. It is configuration only. No document type code, stage number, status code or field
name appears in the source; every one of them is chosen in the UI from what the installation already
has, and checked at publish time.

It extends the existing Automation section (`/settings/automation`) instead of replacing it: the board
that shows types, cycles and the links between them stays exactly as it is, and gains two neighbours,
Workflows and Runs. Naming, because "workflow" already means an approval cycle in this product: the
tables are `automation_*`, the UI calls one a **Workflow** in English and **مسار أتمتة** in Arabic, and
the existing cycle keeps the name **دورة اعتماد**.

New capability `admin.automations` (CFO, GM, Administrator), enforced on every route below. The
existing board keeps `admin.documentTypes`.

## 2. Tables

| Table | Purpose | Key columns and constraints |
| --- | --- | --- |
| `automation_workflows` | One automation | `id`, `name_en`, `name_ar`, `site_id` (null = every factory), `owner_user_id` (who is told when it fails), `acting_user_id` (the account the engine acts as), `status` in `draft|live|paused`, `current_version_id`, `created_by`, `archived_at` |
| `automation_versions` | One immutable snapshot of the graph | `workflow_id`, `version_no`, `definition jsonb`, `status` in `draft|published|superseded`, `created_by`, `published_at`, `published_by`. Unique `(workflow_id, version_no)`; a published row is never updated |
| `automation_trigger_index` | Which live version hears which trigger | `workflow_id`, `version_id`, `trigger_type`. Written on publish, deleted on supersede. Lets the domain ask "does anyone listen to this?" with one indexed query |
| `automation_events` | The trigger inbox, and the record of every event that arrived | `type`, `document_id`, `site_id`, `payload jsonb` (the snapshot the run will see), `dedupe_key` **unique**, `state` in `pending|claimed|done|filtered|failed`, `reason_code`, `occurred_at` |
| `automation_runs` | One run of one workflow on one event | `workflow_id`, `version_id`, `event_id`, `document_id`, `status`, `cursor jsonb` (position in the graph, loop stack, variables), `cancel_requested_at`, `error`, `reason_code`, `started_at`, `finished_at`. **Unique `(workflow_id, event_id)`** |
| `automation_steps` | One node execution | `run_id`, `node_id`, `node_kind`, `loop_index`, `seq`, `status`, `attempt`, `next_attempt_at`, `locked_until`, `idempotency_key` **unique**, `input jsonb`, `output jsonb`, `error`, `reason_code`, `wait_until`, `started_at`, `finished_at`, `duration_ms`. **Unique `(run_id, node_id, loop_index)`** |
| `automation_step_attempts` | Every attempt of every step | `step_id`, `attempt_no`, `outcome` in `succeeded|failed|timeout|refused`, `request jsonb`, `response_status`, `response_body`, `error`, `started_at`, `finished_at`. This is what the run log reads |
| `automation_webhook_tokens` | The inbound token of a workflow | `workflow_id`, `label`, `token_hash` unique, `last_used_at`, `revoked_at`. Same shape as `integration_tokens`; the token is shown once |

`documents` gains one nullable column, `automation_step_id uuid`, with a unique index, so a paper
created by an automation can never be created twice by the same step.

## 3. The definition document

```json
{ "version": 1,
  "nodes": [ { "id": "n1", "kind": "trigger", "labelEn": "", "labelAr": "", "x": 0, "y": 0, "config": {} } ],
  "edges": [ { "from": "n1", "to": "n2", "when": null } ] }
```

Node kinds: `trigger`, `condition`, `action`, `wait`, `loop`, `end`.

Trigger `config.type`: `paper_created`, `paper_submitted`, `stage_approved`, `stage_returned`,
`paper_status`, `deadline_passed`, `field_changed`, `webhook`, `schedule`. Each carries an optional
filter condition and, where it applies, its own settings (which statuses, which field, which schedule).

Condition model, composed, not a single row like the cycle branch uses today:

```
Condition = { op: "and"|"or", items: Condition[] }
          | { op: "not", item: Condition }
          | { field: FieldRef, cmp: "eq"|"neq"|"gt"|"gte"|"lt"|"lte"|"contains"|"in"|"empty"|"notEmpty", value }
```

`FieldRef` is a closed vocabulary of the paper's own columns (`paper.number`, `paper.amount`,
`paper.currency`, `paper.status`, `paper.step`, `paper.typeCode`, `paper.siteId`, `paper.departmentId`,
`paper.creatorId`), the paper's own form fields (`paper.field.<key>`, the key coming from the type's
stored form schema), the trigger (`trigger.fromStatus`, `trigger.toStatus`, `trigger.step`,
`trigger.actorId`), the event (`event.<path>`) and the run's own variables (`run.vars.<name>`).

Actions (`action` node, `config.action`): `create_paper` (type chosen from the installation's types,
site and creator from the trigger or a fixed account, values mapped field by field, raised as a draft
or sent on in the same step), `set_field`, `assign_stage` (open step holder set to an account, or to
the first account holding a chosen role in the paper's factory), `decide` (approve or return the paper
through the same path a person uses: the capability check, the decision row, the signature rule and the
audit entry all apply exactly as they do for a person, and the audit entry says it was made by the
acting account as the automation), `webhook` (url, method, headers, sealed secret, timeout, body
template), `notify` (audience: a person, a role, the creator, the current step holder, the department
manager; text in English and Arabic), `start_workflow` (another workflow id).

There is no action that moves a paper past an open stage. A stage that should be skipped is a cycle
design problem, not an automation permission: years later the record has to say whether the department
manager approved or a workflow went round him.

`wait` suspends a run: a duration in seconds, or until a time, capped at 30 days. `loop` iterates over
a list (the lines of a paper, an event array) with `maxIterations` 1..100, a `body` edge and a `done`
edge. Branching is an edge `when: "true"|"false"` out of a `condition` node.

Templates in `webhook` bodies and `notify` text use the existing `{{path}}` renderer from
`integration-service.ts`, so there is one templating language in the product, not two.

Publish validation (all refusals carry a reason code, see section 8): exactly one trigger; every node
reachable; every `condition` with both edges; every `loop` with `body` and `done` and a bounded count;
no cycle outside a loop; type, field, stage, status, role, account and URL all exist; template paths
resolve; the acting account exists and is active.

## 4. States

Workflow: `draft` (never published) → `live` → `paused` ⇄ `live`; `archived` on delete, which keeps
every run.

Version: `draft` → `published` → `superseded`. Editing a `live` workflow writes a new `draft` version
and leaves the published one untouched; publishing supersedes the old one. A run keeps the
`version_id` it started with, so in-flight runs finish on their own version.

Run: `queued` → `running` → (`waiting` ⇄ `running`) → `succeeded` | `failed` | `cancelled`.

Step: `pending` → `running` → `succeeded` | `waiting` | `failed` (will retry, `next_attempt_at` set) |
`dead` (attempts exhausted) | `skipped` (branch not taken) | `cancelled`.

## 5. Execution

The queue is the tables. Nothing lives in memory, so a restart resumes and a second replica cannot
double-run. One tick per cluster under a session advisory lock (`JOB_LOCK.automationDispatch`, the same
mechanism as the integration dispatcher):

1. Recover: a step `running` with `locked_until < now()` is what a killed process leaves. It goes back
   to `failed` with `reason_code = stale_lease_recovered` and the next attempt due immediately.
2. Expand: `pending` events are matched against `automation_trigger_index`; each (workflow, event) pair
   either becomes a run or is written `filtered` with `condition_not_met`.
3. Execute: up to `AUTOMATION_BATCH` ready steps, each claimed by
   `UPDATE ... WHERE id = $1 AND status IN ('pending','failed') AND next_attempt_at <= now() RETURNING *`.
   A claim that returns no row means someone else has it; nothing else to do.
4. Wake: a `waiting` step whose `wait_until` has passed is claimed and *finished*, never re-armed: a
   wait that is over moves the run to the node after it.

`start_workflow` carries a depth counter on the run and refuses past `AUTOMATION_MAX_DEPTH` with
`recursion_limit`; the unique `(workflow_id, event_id)` also stops two workflows calling each other
over the same event.

Each step runs in three separate database touches, never one long transaction: claim (short tx), do the
work (no transaction open), record the result (short tx). **No outbound call is ever made while a
transaction is open**; a test proves it by checking the pool's checked-out count while a fake slow
endpoint is being called.

Cancellation sets `cancel_requested_at`; the executor stops before the next step, pending steps become
`cancelled`, and the run ends `cancelled`. A call already in flight finishes, because it cannot be
unsent, and the log says so.

## 6. Idempotency rule

Four uniques, each one a duplicate the engine can no longer make:

1. `automation_events.dedupe_key`: the same source event arriving twice is one row.
2. `automation_runs (workflow_id, event_id)`: one run per workflow per event.
3. `automation_steps (run_id, node_id, loop_index)`: one step per node per iteration; a retry reuses
   the row and increments `attempt`, it never creates a second one.
4. `documents.automation_step_id`: one paper per step, whatever happens to the process.

The step key is `sha256(workflow_id : event_id : node_id : loop_index)`, stored on the step and sent as
the `Idempotency-Key` header on every outbound attempt, so a call that landed but whose response we
lost is recognised by the receiver instead of being acted on twice.

Database side effects (create a paper, set a field, assign, move, notify, start another workflow) are
written in the same transaction that marks the step `succeeded`: a crash before commit rolls back both,
a crash after commit cannot repeat the step. An outbound call cannot be transactional, so the step row
plus the idempotency header is the guarantee, and every attempt is recorded.

## 7. Retry policy

| | |
| --- | --- |
| Retried | `webhook`, and any database action that failed with a transient error (serialization `40001`, deadlock `40P01`, connection loss) |
| Not retried | a business refusal from the product (4xx `AppError`, for example the acting account cannot create that type) and a configuration error. These go straight to `dead` with the reason code, because retrying a refusal only repeats it |
| Attempts | `AUTOMATION_MAX_ATTEMPTS`, default 5, 1..20 |
| Delay | `min(AUTOMATION_RETRY_MAX_MS, base * 2^(n-1))`, then jitter to between 50% and 100% of that value, base `AUTOMATION_RETRY_BASE_MS` default 2000, cap default 300000 |
| Timeout | every outbound call: node `timeoutMs`, default `AUTOMATION_HTTP_TIMEOUT_MS` 10000, allowed 500..120000, enforced with `AbortController` |
| Dead letter | step `dead` with the real error and reason code, run `failed`, a notification to the workflow owner, one error log line |
| Replay | `POST /automation/steps/:id/replay` puts a `dead` step back to `pending` with a fresh attempt budget, keeps the old attempts in the log, and records who replayed it and when. The run goes back to `running` |

Jitter takes an injected random source, so the tests can assert exact schedules.

**Invariant (INV-23): a retryable failure is `failed` with `next_attempt_at`; only a `wait` node sets
`waiting` with `wait_until`; a step that gave up is `dead`.** The queue is driven by status, not by
words: `readySteps` picks steps in `(pending, failed)` and `claimDueWaits` only wakes `waiting` steps
that carry a `wait_until`. A failed step relabelled into `waiting` would therefore never be retried and
its run would hang forever. So a step that failed and has a retry scheduled keeps the status `failed`
and is *labelled* "Retrying" on the runs page; a 4xx refusal and a dead step keep saying they gave up.

## 8. Failure visibility, the acceptance criterion

Every failure path has three faces, none of them optional:

1. **Reason code.** A closed catalogue in `domain/automation-policy.ts`: `definition_invalid`,
   `trigger_missing`, `trigger_duplicate`, `node_unreachable`, `branch_incomplete`, `loop_unbounded`,
   `template_path_unknown`, `type_unknown`, `field_unknown`, `stage_unknown`, `role_unknown`,
   `account_unknown`, `url_invalid`, `timeout_out_of_range`, `acting_account_not_allowed`,
   `condition_not_met`, `outbound_timeout`, `outbound_http_error`, `outbound_network_error`,
   `paper_create_refused`, `paper_not_found`, `step_not_open`, `loop_limit_reached`,
   `recursion_limit`, `wait_too_long`, `attempt_exhausted`, `stale_lease_recovered`, `run_cancelled`.
   Server refusals answer `422` with `error.fields.<field> = <reason code>`, the way the rest of the
   API already does.
2. **A human message in English and Arabic.** The notification carries the reason code and the raw
   detail; the screen renders both languages from `automation.reason.<code>` in `en.json` and
   `ar.json` (with the Arabic plural forms the file already uses). The run log shows the same sentence
   next to the step.
3. **A log line.** `app.log.error({ workflowId, runId, stepId, nodeId, reasonCode, err }, ...)` for a
   failure, `warn` for a filtered event, `info` for a replay or a cancellation.

## 9. Trigger wiring

Events are written inside the transaction that causes them, so an event can never describe something
that rolled back:

| Trigger | Written in |
| --- | --- |
| `paper_created` | `DocumentLifecycleService.createDraft` |
| `paper_submitted` | `submit` |
| `stage_approved`, `stage_returned` | `approve`, `returnDocument` |
| `paper_status` | every transition: `submit`, `approve`, `returnDocument`, `withdraw`, `pay`, `purchase`, `cancel` |
| `field_changed` | `updateDraft`, one event per changed key |
| `deadline_passed` | engine sweep over open rows of `document_deadlines` (step and resubmit), one event per document, revision, kind and step |
| `webhook` | `POST /automation/webhook/:token` |
| `schedule` | engine sweep materialising a slot, dedupe key `workflow:slot` |

The write is skipped when no live version subscribes to that trigger type, which one indexed query on
`automation_trigger_index` answers. If the write itself fails, the paper action still commits and the
failure is logged with its reason code; a paper must never be lost because an automation could not be
told.

## 10. API

`GET/POST /automation/workflows`, `GET/PATCH/DELETE /automation/workflows/:id`,
`PUT /automation/workflows/:id/definition`, `POST /automation/workflows/:id/publish`,
`POST /automation/workflows/:id/pause`, `POST /automation/workflows/:id/resume`,
`GET /automation/workflows/:id/versions`, `GET /automation/versions/:id`,
`POST /automation/workflows/:id/tokens`, `DELETE /automation/workflows/:id/tokens/:tokenId`,
`GET /automation/runs`, `GET /automation/runs/:id`, `POST /automation/runs/:id/cancel`,
`POST /automation/steps/:id/replay`, `GET /automation/overview`,
`POST /automation/webhook/:token` (public, token is the credential, added to the route-guard list with
that reason; limited per token per minute and capped in body size, both refusals carrying a reason
code like every other refusal).

## 11. UI

Automation section, three tabs, same design system, both themes, Arabic right to left:

- **Board**: unchanged.
- **Workflows**: list with name, state chip, version, trigger, runs in the last day, last run, and the
  actions that exist (open, publish, pause, resume, archive).
- **Canvas**: the existing `CanvasBoard` with the new node kinds, an inspector panel for the selected
  node (trigger settings, condition builder, action fields, loop bound, wait length), validation
  errors listed with their reason codes, Save draft, Publish, version history.
- **Runs**: history with filters (workflow, state, paper, date), and a run page: header with workflow,
  version, the account the engine acted as, trigger, paper, state and duration; the step list in order with state, attempt, duration and
  reason; each step expandable to the request it sent and the response it got; replay on a dead step,
  cancel on a running run.

## 12. Tests, and how each failure is actually produced

| Case | How it is produced | What must be true |
| --- | --- | --- |
| Slow network | a local HTTP server that holds the first request past the node timeout, then answers | attempt 1 recorded `timeout`, step `failed`, retried, one distinct idempotency key seen by the server, step ends `succeeded`, one delivered effect |
| Network down | the server is closed (`ECONNREFUSED`), then started | step `failed` with `outbound_network_error`, `next_attempt_at` grows by the backoff schedule, later attempt succeeds, no duplicate effect |
| The other side never answers | a server that never responds | attempts exhaust at the configured count, step `dead` with the real error, run `failed`, owner notification with the reason code, replay then delivers and the run succeeds |
| Same event twice | the same webhook posted twice, and the same domain event emitted twice | one event row, one run, one step, one paper, one outbound call |
| Server killed mid-run | a step claimed with a lease and abandoned, exactly the row a killed process leaves, then a fresh engine on the same database | the run resumes at the unfinished step, completed steps are not repeated, paper count stays 1 |
| Workflow edited in flight | a run parked on a `wait`, a new version published that changes the next action | the run finishes on its own `version_id` and performs the old action |
| Acting account suspended | the account the workflow acts as is disabled, then an event arrives | the step stops with `acting_account_unavailable`, the run fails, the owner is told, and the endpoint is never called |

Also covered: no outbound call with a transaction open (`pg_stat_activity` checked from inside the
endpoint being called, which must show nothing `idle in transaction`), a publish refused for an unknown
type and for an unknown field, an unknown webhook token, a payload over the cap, an account without the
capability, the zero-workflow fresh install, route guards and i18n parity.

## 13. Non-negotiables, checked

- Zero hardcoded values: no type code, stage number, status code, field name, URL, limit or timeout in
  the source; limits and timeouts are environment variables validated at startup, text is in the
  translation files.
- Nothing working is removed: the board, cycles, types, integrations and every existing route stay.
- Built on what exists: the same node and edge canvas model, the same `{{path}}` templates, the same
  notification table, the same advisory-lock job pattern, the same error and reason-code style, the
  same sealed-secret primitive as integrations.
- No invented sample data: a fresh install has zero workflows, zero runs, zero events.

## 14. Decisions, as the build lead settled them

1. One automation is a **Workflow** / **مسار أتمتة**; the approval cycle stays **دورة اعتماد**.
2. No `move_stage`. An automation may assign the holder of an open stage, notify, create papers, set
   fields, start another workflow, and approve or return through the person's own path. The run log and
   the audit entry then say the acting account approved as the automation, which is true and provable.
3. The engine acts as one configured account per workflow (`acting_user_id`), so every existing grant,
   paper right and capability applies to it. There is no god-mode engine, the acting account is shown on
   the run page, and a workflow whose acting account can no longer do what it does shows a warning on
   its card.
4. The capability key is `admin.automations`.
