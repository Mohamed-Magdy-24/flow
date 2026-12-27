# 63-suggestions audit

First audited 2026-12-27 against `main` at `4adb38b` (29/21/13), then
re-audited 2026-12-27 against the current local tree (HEAD `889e56b` plus a
large uncommitted rename/refactor working tree — `_parts/` paths cited below
may now live under named folders; statuses were re-verified by grep, not by
path). Read-only; no code was changed for this audit.

**Counts now: 41 EXISTS / 21 PARTIAL / 1 MISSING** (of 63).
The only fully MISSING item is #58 Active Directory / SSO. Several PARTIALs
are code-complete but operator/native-blocked (#36, #37, #55, #63).

Status meaning: EXISTS = working surface found in code (UI + backend where
applicable); PARTIAL = a related mechanism exists but the suggestion as named
is incomplete; MISSING = no evidence found. Items are numbered in the order
of the suggestion list (canvas 1–11, automation 12–18, paper 19–25, speed
26–29, motion 30–33, mobile 34–37, collaboration 38–40, security 41–45,
reports 46–48, onboarding 49–51, extras 52–63).

## Priority items

| # | Item | Status | Evidence / gap |
|---|------|--------|----------------|
| 3 | Live validation (canvas) | EXISTS | See priority table. |
| 4 | Preview (canvas) | EXISTS | "Test route" panel walks the unsaved board with sample values: `web/src/features/settings/CanvasBoard_parts/part_25.tsx`, `web/src/features/settings/canvasSimulation.ts`. |
| 10 | Draft / publish (cycle) | EXISTS | `backend/migrations/111_cycle_versions.sql` (draft/published, one draft per cycle), `PUT /admin/cycles/:id/draft`, `POST /admin/cycles/:id/publish` in `backend/src/interfaces/http/routes/canvas-routes.ts`, UI `web/src/features/settings/CycleVersionsPanel.tsx`, `web/src/shared/cycle-versions.ts`. Automation workflows also have draft/live/paused (`docs/AUTOMATION.md`). |
| 12 | Automation conditions | EXISTS | Cycle true/false condition stages (`backend/src/domain/cycle-condition.ts`, validated on save, runtime follows edges — `docs/FEATURES.md` #57) and automation condition trees (`backend/src/domain/automation-condition.ts`, `docs/AUTOMATION.md`). |
| 13 | Escalation | EXISTS | SLA sweep reminds then escalates past thresholds: `backend/src/application/sla-service.ts`, wired in `backend/src/main.ts` (`SLA_ESCALATE_HOURS`, default 48); `step_escalated` notification/push (`backend/src/domain/notification-events.ts`, `backend/src/domain/push.ts`); vacant-role escalation `backend/src/application/stage-holders.ts`, `backend/migrations/106_vacant_role_escalations.sql`. Note: thresholds are global config, not per-stage/per-cycle. |
| 19 | Paper progress | EXISTS | Stage n-of-total and percent: `web/src/features/documents/CycleMap.tsx` (`flow.stageOf`), `web/src/features/documents/FlowView_parts/part_2.tsx` (stages approved x/y, percent), live state in `web/src/features/documents/cycleGraphState_parts/`. |
| 20 | Blocker | EXISTS | See priority table. |
| 23 | Smart notify | PARTIAL | Per-event mute preferences (`web/src/features/settings/NotificationPrefsPage.tsx`, `backend/src/interfaces/http/routes/notification-routes.ts`), reminder + escalation events, push. No digest, quiet hours, snooze, or timing/batching intelligence found. |

## All 63 items

| # | Item | Status | Evidence / gap |
|---|------|--------|----------------|
| 1 | Canvas templates | PARTIAL | PDF form templates exist (`web/src/features/settings/PdfTemplatePanel.tsx`) and demo cycles/types are seeded (`backend/src/infrastructure/db/demo-configuration.ts`), but no cycle/canvas template gallery or "start from template" in the canvas (`CanvasBoard_parts/`, `TypeCanvasPage.tsx`: no template/preset hits). |
| 2 | Autobuild (generate cycle) | EXISTS | `POST /admin/cycles/autobuild` (`domain/cycle-autobuild.ts`, `suggestions-routes.ts`), web `CyclesPage/CyclesAutobuild.tsx`, mobile board regenerate. See slice note below. |
| 3 | Live validation | EXISTS | See priority table. |
| 4 | Preview | EXISTS | See priority table. |
| 5 | Undo / redo | EXISTS | Web canvas history (`CanvasBoard/boardHistory.ts` + tests, toolbar + Ctrl/Cmd+Z/Shift+Z/Y). Mobile board has no canvas editor. |
| 6 | Tidy (auto-layout) | EXISTS | Tidy button: `web/src/features/settings/CanvasBoard_parts/part_24.tsx`, wired in `part_32.tsx`. |
| 7 | Copy cycle | EXISTS | `POST /admin/cycles/:id/copy` (`paper-extras-service/cycle-copy.ts`), web + mobile buttons, audited. |
| 8 | Node comments | EXISTS | Node `config.comments`, web `CanvasBoard/NodeComments.tsx` + count badge, mobile stage cards; travels through save/draft/rollback/copy. |
| 9 | Owner workload | EXISTS | `GET /tracking/workload` (`backend/src/interfaces/http/routes/tracking-routes.ts`, `tracking-service_parts/part_1.ts`), web `TrackingPage.tsx`, mobile tracking cubit/screen. |
| 10 | Draft / publish | EXISTS | See priority table. |
| 11 | Version history | EXISTS | `cycle_versions` table + history/rollback endpoints (`canvas-routes.ts`), `CycleVersionsPanel.tsx`, mobile `cycle_versions_panel.dart`; automation versions likewise (`docs/AUTOMATION.md`). |
| 12 | Conditions | EXISTS | See priority table. |
| 13 | Escalation | EXISTS | See priority table. |
| 14 | Deputy | EXISTS | Delegations with time window, optional type scope, on-behalf marking, audit: `backend/src/application/delegation-service.ts`, `web/src/features/settings/DelegationsPage.tsx` (`docs/FEATURES.md` #34). |
| 15 | Parallel approval / quorum | EXISTS | Per-stage quorum 1–20 (`workflow_steps.approval_quorum`, migration 116), votes in `step_approvals`; not fork/join routing. See slice note below. |
| 16 | Simulation | EXISTS | Same test-route mechanism as #4: `canvasSimulation.ts` + `CanvasBoard_parts/part_25.tsx`, with tests (`canvasSimulation.test.ts`). |
| 17 | Post-approval actions | EXISTS | Via automation: `stage_approved` / `paper_status` triggers with actions (create paper, set field, assign, decide, webhook, notify, start workflow) — `docs/AUTOMATION.md`, `backend/src/application/automation-action-handlers_parts/`. Not a per-stage built-in action list in the cycle editor. |
| 18 | Resubmission | EXISTS | Return with mandatory comment and resubmit path, return deadlines, `resubmit_due_soon` / `resubmit_overdue` notifications: `backend/src/application/document-lifecycle-service_parts/part_4.ts`, `backend/src/application/deadline-service.ts`, `NotificationPrefsPage.tsx` event list. |
| 19 | Paper progress | EXISTS | See priority table. |
| 20 | Blocker | EXISTS | Per-paper blocker {stage, role, holders with photo, waiting hours} on web + mobile (`PaperProgressBlocker`). Also: | See priority table. |
| 21 | Forecast | PARTIAL | Average decision hours per stage and per person exist (`backend/src/application/dashboard-service.ts` avgByStage, `monitoring-service_parts/part_0.ts`, `docs/FEATURES.md` #44), but no per-paper estimated completion/forecast date. |
| 22 | Waiting reason | PARTIAL | A reason is captured when a paper is returned (`returnedComment`, `document-lifecycle-service_parts/part_4.ts`); no reason recorded/shown while a paper simply waits at a stage. |
| 23 | Smart notify | PARTIAL | See priority table. |
| 24 | Timeline | EXISTS | Paper timeline web + mobile: `web/src/features/documents/FlowView_parts/`, `DocumentDetailPage.tsx`, `mobile/lib/features/documents/.../timeline_section.dart`. |
| 25 | Before / after | EXISTS | Audit entries carry before/after and the UI renders field-by-field changes: `backend/src/infrastructure/security/audit-hash.ts`, `web/src/features/settings/auditDetails.tsx`. |
| 26 | Autosave | EXISTS | Debounced non-sensitive form autosave, web and mobile: `web/src/shared/drafts/draft-store.ts` (`useAutosaveDraft`), `mobile/lib/features/documents/.../new_document_form_state_t_part.dart`. |
| 27 | Optimistic updates | PARTIAL | Only notification-preference toggling is optimistic (`NotificationPrefsPage.tsx` onMutate/setQueryData with rollback); document actions wait for the server response. |
| 28 | Instant search | PARTIAL | Debounced (300 ms) list/archive search (`web/src/shared/hooks/useDebouncedCallback.ts`, `DocumentListPage_parts/`, `useArchivePage.ts`) and a full-text index on summary (`backend/migrations/001_init.sql`). No global instant search / command palette. |
| 29 | Progressive loading | EXISTS | Route-level lazy loading + Suspense (`web/src/App.tsx`), skeleton rows (`web/src/design-system/components/Skeleton/`). |
| 30 | Paper-move motion | EXISTS | Flow view motion driven by document state (`web/src/features/documents/FlowView.test.tsx`, `CycleMap.tsx` animated route), motion tokens `web/src/design-system/tokens/motion.css`. |
| 31 | Loader | EXISTS | Animated loading mark (`web/src/design-system/components/FlowMark/FlowMark.tsx`, `LoadingMark` in `App.tsx`) and skeletons. |
| 32 | Themes | EXISTS | Theme + accent picker with live preview (`web/src/features/settings/ThemePicker.tsx`, `web/src/design-system/tokens/themes.css`), mobile theme cubit/palettes (`mobile/lib/core/theme/`). |
| 33 | Micro-interactions | PARTIAL | Toast/chart/count-up/tab transitions exist (`web/src/design-system/components/`), but no haptics, confetti/celebration, or deliberate micro-interaction layer found. |
| 34 | Mobile parity | PARTIAL | Mobile covers documents, archive, tracking, automation (view/runs), settings incl. cycle board and doc-type editor (`mobile/lib/features/`). Web-only areas remain (budgets, dashboards, monitoring, Navision, ETA, inbox); mobile-only messages/insight. Not full parity. |
| 35 | Push | EXISTS | FCM (mobile) + Web Push, queued transactionally, config-gated (nothing sends until an operator configures credentials): `backend/src/infrastructure/push/fcm-client.ts`, `web-push-client.ts`, `mobile/lib/features/push/`, `docs/PUSH_NOTIFICATIONS.md`. |
| 36 | Approve from notification | PARTIAL | `POST /notifications/:id/act` approve/return through normal lifecycle + push `category: paper_approval` with actions (`productivity/notification-action.ts`, `docs/productivity.md`). Gap: action buttons render only where the native push layer supports categories — native side unverified. |
| 37 | Biometric | PARTIAL | Gate logic/lockout/password fallback implemented + tested behind method channel `com.flow.flow_mobile/biometric` (`mobile/lib/features/productivity/biometric_gate.dart`). Gap: no native Android/iOS prompt, no `local_auth` in pubspec — availability reports unavailable, password login used. |
| 38 | Mention | PARTIAL | @-person / @-type pickers exist for assigning holders and references (`web/src/features/settings/PersonMentionPicker.tsx`, `TypeMentionPicker.tsx`), but no @mention of people inside paper comments/chat (`ChatPanel.tsx` has none) and no mention notification. |
| 39 | Internal comments | EXISTS | Per-paper chat/comments with edit, moderator hide, audit: `web/src/features/documents/ChatPanel.tsx`, `backend/src/application/chat-service.ts`. |
| 40 | Follow (paper) | EXISTS | `document_followers` (migration 117), follow/unfollow + count web + mobile, `followed_paper_update` fan-out, payload excludes amount. |
| 41 | Stage permissions | PARTIAL | Role/person holder per stage plus per-person paper rights (create/receive/print/send per factory/route, `backend/src/domain/paper-permissions.ts`, `paper-permission-routes.ts`) and capabilities. No per-stage view/edit permission matrix beyond holder assignment. |
| 42 | Audit log | EXISTS | Hash-chained audit with before/after, admin UI: `backend/src/infrastructure/repositories/audit-repository.ts`, `audit-hash.ts`, `web/src/features/settings/AuditPage.tsx`. |
| 43 | Override | PARTIAL | Break-glass emergency view of one paper, capability-gated, notified and audited (`POST /documents/:id/break-glass`, `backend/src/domain/capabilities_parts/part_0.ts`). No force-approve / skip-stage override (automation explicitly refuses to move a paper past an open stage, `docs/AUTOMATION.md`). |
| 44 | E-signature | EXISTS | Approver draws/uploads a signature at approval, stored per stage/revision, printed on the voucher PDF: `backend/migrations/040_signatures_returns_statuses.sql`, `document-signature-repository.ts`, `web/src/features/documents/SignaturePad*` (`docs/FEATURES.md` #51). Note: drawn signature image, not a cryptographic/PKI signature. |
| 45 | One session + 2FA | PARTIAL | TOTP 2FA exists, opt-in per account, web + mobile, with recovery codes (`docs/TWO_FACTOR.md`, `backend/src/infrastructure/repositories/totp-repository.ts`). Single-session is not enforced: refresh-token families are revoked on password change/logout-all paths (`refresh-token-repository.ts` `revokeAllForUser`), but concurrent sessions are allowed. |
| 46 | Cycle health | PARTIAL | Dashboards/monitoring/tracking give pending-by-stage, avg decision hours, stuck papers, workload (`dashboard-service.ts`, `MonitoringPage.tsx`, `TrackingPage.tsx`); no per-cycle health score or cycle-level health view. |
| 47 | Export | EXISTS | Dashboard CSV, documents-list CSV, document PDF export/print (`docs/FEATURES.md` #22, #41, #45; `web/src/features/dashboards/DashboardsPage.tsx`). |
| 48 | Department / person reports | EXISTS | Dashboard aggregates by department (`dashboard-service.ts` `byDepartment`, CSV export), per-person waiting/avg-decision monitoring (`monitoring-service_parts/part_0.ts`, `MonitoringPage.tsx`) and per-holder workload (#9). Separate screens, not one report builder. |
| 49 | Setup assistant | EXISTS | Setup checklist derived from real counts with percent, next step, and links to the exact page per step (`productivity/setup-assistant.ts`, `/reports` page `ProductivityPage.tsx`). Checklist, not an in-place guided form wizard. |
| 50 | Tour + skip | EXISTS | Web tour with skip/finish corner (`web/src/features/onboarding/TourFlow_parts/part_7.tsx`), mobile tour where finish and skip stamp completion the same way (`mobile/lib/features/onboarding/presentation/cubit/onboarding_cubit.dart`). |
| 51 | Demo data | PARTIAL | Demo accounts/types/cycles seed exists but is development/test-only and env-gated (`SEED_DEMO`, `backend/src/infrastructure/db/seed-cli.ts`, `demo-configuration.ts`); no in-app demo tenant/data toggle for a live installation. |
| 52 | Amount in words | EXISTS | Arabic tafqeet + English (`domain/amount-words.ts`), voucher PDF + paper + print sheet, web + mobile; masked amount yields no words. |
| 53 | QR | EXISTS | QR linking to the document on the voucher PDF (`backend/src/infrastructure/pdf/voucher-pdf_parts/part_1.ts`) and ETA QR payload handling (`backend/src/domain/eta/qr.ts`). |
| 54 | Recurring papers | EXISTS | `recurring_papers` (migration 117), weekly/monthly/quarterly/yearly from web or mobile, 15-min sweep raises a fresh draft, owner notified. |
| 55 | Email to paper | PARTIAL | `POST /productivity/email-paper` parses raw RFC 822, `[CDV] title` type, `key: value` fields, Message-ID idempotency (`productivity/email-paper.ts`). Gaps: no IMAP mailbox poller (needs operator credentials; a person/gateway posts the raw email) and attachment files are recorded by name/type, not stored. |
| 56 | Bulk approve | EXISTS | Web: selection, confirm dialog, per-document validation, signature handling (`POST /documents/bulk-approve`, `web/src/features/approvals/ApprovalsPage_parts/part_5.tsx`, `part_6.tsx`). No mobile bulk approve found. |
| 57 | Offline | PARTIAL | Autosaved drafts, idempotent writes, retry, plus mobile offline approve/return queue in secure storage flushing oldest-first with conflict reporting (`mobile/lib/features/productivity/offline_approve_queue.dart`). No offline reading/local DB/sync of papers — viewing still needs the server. |
| 58 | Active Directory / SSO | MISSING | No LDAP/SAML/OIDC/Entra/SSO login in backend, web, or mobile. |
| 59 | Tenant copy | PARTIAL | Configuration export/import with dry-run preview moves configuration between installations (`backend/src/application/configuration-export-service.ts`, `web/src/features/settings/ConfigurationTransferPage_parts/part_3.tsx`); no in-product tenant clone (tenancy is quota/RLS groundwork, `backend/migrations/104_tenant_quotas_rls_phase2.sql`). |
| 60 | Import | PARTIAL | Archive zip bulk import (`backend/src/application/archive-import-service.ts`, mobile bulk archive sheet) and configuration import (#59); no CSV/Excel import of users or paper data. |
| 61 | Archive policy | EXISTS | Configurable auto-archive-after-days rule plus manual/scheduled filing, audited: `backend/src/application/archive-policy-service.ts`. |
| 62 | Audit export | EXISTS | `GET /audit-log/export?format=csv|xlsx|pdf|json` (admin.audit, site-scoped, 5,000-row cap, formula-injection safe), buttons on `/reports`. |
| 63 | WhatsApp | PARTIAL | Manual `wa.me` send link works with no secrets; Meta Cloud API auto-send implemented but gated on operator `WHATSAPP_ACCESS_TOKEN`/`WHATSAPP_PHONE_NUMBER_ID`/`WHATSAPP_TEMPLATE_NAME` and unproven until real credentials + approved template exist (`productivity/whatsapp.ts`, status endpoint names what is missing). |

## Remaining gaps by priority (re-audit 2026-12-27)

Effort: S = under a day, M = 1–3 days, L = over 3 days / architectural.
"Operator" = blocked on credentials/native approval, not code.

| Pri | # | Item | Status | Gap | Effort |
|-----|---|------|--------|-----|--------|
| P1 | 58 | Active Directory / SSO | MISSING | No LDAP/SAML/OIDC/Entra login anywhere. Needs IdP choice + operator tenant before code. | L (operator first) |
| P1 | 45 | One session + 2FA | PARTIAL | TOTP exists; concurrent sessions still allowed, no single-session enforcement. | S–M |
| P1 | 38 | Mention in paper chat | PARTIAL | @-pickers exist for holders/references; no @mention inside comments, no mention notification. | M |
| P1 | 23 | Smart notify | PARTIAL | Summary-rich notices + mutes; no digest, quiet hours, or snooze. | M |
| P1 | 36 | Approve from notification | PARTIAL | Act endpoint + push category done; native action-button rendering unverified. | S (native check) |
| P1 | 37 | Biometric | PARTIAL | Dart gate done; native prompt / `local_auth` package approval missing. | S (operator/native) |
| P2 | 1 | Canvas templates | PARTIAL | Autobuild + PDF templates exist; no cycle template gallery / start-from-template. | M |
| P2 | 21 | Forecast | PARTIAL | Avg decision hours exist; no per-paper estimated completion date. | S–M |
| P2 | 22 | Waiting reason | PARTIAL | Reason only on return; none recorded/shown while waiting. | S |
| P2 | 28 | Instant search | PARTIAL | Debounced list/archive search; no global search / command palette. | M |
| P2 | 41 | Stage permissions | PARTIAL | Holder + paper rights exist; no per-stage view/edit matrix. Security-sensitive design. | M–L |
| P2 | 43 | Override | PARTIAL | Break-glass view exists; no force-approve/skip-stage (deliberate — needs Magdy decision, compromised-admin model). | M (decision first) |
| P2 | 46 | Cycle health | PARTIAL | Dashboards/tracking aggregates; no per-cycle health score/view. | M |
| P2 | 55 | Email to paper | PARTIAL | Parser endpoint done; IMAP poller + attachment storage missing. | M (operator mailbox) |
| P2 | 60 | Import | PARTIAL | Archive-zip + config import; no CSV/Excel import of users/papers. | M |
| P2 | 63 | WhatsApp | PARTIAL | Manual wa.me works; auto-send unproven without Meta credentials/template. | S (operator) |
| P3 | 27 | Optimistic updates | PARTIAL | Only notification prefs optimistic; document actions wait for server. | M |
| P3 | 33 | Micro-interactions | PARTIAL | Toasts/transitions exist; no haptics/celebration layer. | S |
| P3 | 34 | Mobile parity | PARTIAL | Budgets/dashboards/monitoring/Navision/ETA/inbox still web-only. | L |
| P3 | 51 | Demo data | PARTIAL | Env-gated seed only; no in-app demo tenant/toggle. | M |
| P3 | 57 | Offline | PARTIAL | Offline approve queue done; no offline reading/local DB. | L |
| P3 | 59 | Tenant copy | PARTIAL | Config export/import with dry-run; no in-product tenant clone. | L |


## Priority slice implemented 2026-12-27 (#3/#19/#20/#23)

- #3 Live validation: `web/src/features/settings/canvasValidation.ts` mirrors the
  server route rules (duplicate ids/edges, dangling/self edges, branch sides,
  holderless stage, unreachable card) and `CanvasBoard_parts/part_33.tsx` renders
  them live on every edit in the canvas. Server save validation unchanged.
- #19 Progress: backend `domain/paper-progress.ts` + detail `progress`
  {stage,total,percent,daysLeft,overdue}; web `PaperProgressBlocker` (bar,
  stage x/y, days left/overdue) in CycleMap; mobile same in the cycle-graph
  section. Days left is null when the paper has no deadline (never invented).
- #20 Blocker: detail `blocker` {stage,roleCode,holders[{id,name,hasAvatar}],
  waitingHours,since} plus `hasAvatar` on pendingHolders; web shows Avatar
  photo/initials + name, mobile fetches the photo via ProfileRepository with
  initials fallback. Name/photo obey viewHandlers masking.
- #23 Smart notify: `awaiting_action` payload now carries number, trimmed
  summary and stage x/y (`stageNoticePayload`, amount deliberately excluded
  for field-visibility); web and mobile notices render the summary sentence.
  Push payload stays generic by design. Digest/quiet-hours/snooze remain
  PARTIAL as audited above.

## Slice implemented 2026-12-27 (#12/#13/#14/#15)

- #12 Conditions (amount > threshold adds a stage): already existed end to
  end and was verified, not rebuilt. A condition stage carries
  `{field:'amount', op:'gt', value:<threshold>}` with true/false edges
  (`backend/src/domain/cycle-condition.ts`, `cycle-branch.ts`); the web canvas
  edits field/operator/value and both branch targets
  (`CyclesPage_parts/part_9.tsx`, defaulting to amount > 0), the test-route
  simulation mirrors the engine, and mobile reads each branch with its
  condition. Wiring the true side through an extra stage and the false side
  past it is exactly "over the threshold adds a stage"; covered by
  `cycle-branches.test.ts`, `cycle-condition.test.ts` and a new
  amount-over-threshold simulation test in `canvasSimulation.test.ts`.
- #13 Time escalation (24h manager, 48h transfer): the SLA sweep previously
  only reminded holders at 24h and alerted CFO/GM at 48h. Now
  `backend/src/application/sla-service.ts` + `sla-escalation.ts` also tell the
  nearest manager level (holder's department manager, paper's department
  manager, factory manager, then top approvers; never the creator, a prior
  approver, a voted quorum seat, or the holders themselves) at the reminder
  threshold, and at the escalation threshold transfer the stage: to an active
  deputy when one exists, otherwise to that manager through a delegation
  scoped to this one paper (`delegations.document_id`, `origin='escalation'`,
  valid for another escalation window), with the stage assigned to them by
  name so the original holders no longer decide it. Thresholds stay the
  existing `SLA_REMIND_HOURS`/`SLA_ESCALATE_HOURS` config (24/48 default);
  each kind is once-only via `step_alerts` (`manager`/`transfer` kinds,
  migration 116), and a notice/transfer with nobody to receive it is not
  consumed. Audited (`escalate` with level, `transfer` with via/delegation).
- #14 Deputy: already existed (time-windowed delegations, optional type
  scope, on-behalf marking, audit, web + mobile screens) and was verified,
  not rebuilt. It is now also the transfer mechanism for #13, and a
  document-scoped delegation covers that paper only everywhere authority is
  read (step authority, detail actions, pending holders, inbox, handler
  filter). The delegations list now carries `documentId`/`origin`; web shows
  an "Escalation transfer" badge for automatic ones.
- #15 Parallel approval / quorum: was MISSING; implemented as a per-stage
  quorum rather than fork/join graph routing, which the single-current-step
  model (inbox, SLA, progress, signatures) cannot represent honestly.
  `workflow_steps.approval_quorum` (1–20, default 1, migration 116) is set
  from the web canvas node config or the document-type steps input, carried
  through canvas derivation, cycle versioning signature and configuration
  export/import; named-person and subflow stages refuse a quorum above 1.
  Approvals below the quorum are votes in `step_approvals`, keyed by the seat
  (delegator when a deputy votes) so nobody counts twice; the paper stays,
  remaining holders are notified, voted seats leave the pending/blocker/inbox
  lists, and only the completing approval spawns, signs, advances and
  announces. Detail carries `quorum {required, approved}`; web shows it on
  the paper and edits it on the canvas, mobile shows it on the paper and on
  the cycle board stage. Covered by `quorum.test.ts` and
  `parallel-quorum-escalation.test.ts` (quorum, 24h manager, 48h transfer
  scope/exclusivity, deputy-first transfer).

## Slice implemented 2026-12-27 (#2/#5/#7/#8/#40/#52/#53/#54/#56)

- #2 Autobuild: `POST /admin/cycles/autobuild` (`domain/cycle-autobuild.ts`) generates a
  canvas from approver roles in order, with an optional over-threshold extra approver wired
  on the true side of an amount condition (false side skips it; both sides always connected).
  Web cycles screen puts it on the board unsaved for review; mobile cycle board regenerates
  from its approvers and saves after confirmation.
- #5 Undo/redo: web canvas history (`CanvasBoard/boardHistory.ts`, bounded snapshots, drag
  streams coalesce), toolbar buttons + Ctrl/Cmd+Z / Shift+Z / Y. Mobile board is read-and-act
  (no canvas editor), so no undo surface there.
- #7 Copy cycle: `POST /admin/cycles/:id/copy` duplicates workflow, steps, nodes (comments
  included) and edges under a fresh `_copy` code, audited; no type points at the copy until
  linked. Web + mobile buttons.
- #8 Node comments: comments live in node `config.comments` (node ids regenerate on save, so
  a side table would orphan them) — they travel through save, draft/publish, rollback and
  copy. Web inspector adds/lists them with a count badge on the card; mobile stage cards list
  them.
- #40 Follow: `document_followers` (migration 117), follow/unfollow + count on the paper
  (web + mobile), visibility gated by opening the paper; the notification fan-out tells
  followers (`followed_paper_update`, muteable, push-labelled) when the paper moves, payload
  limited to type/number/summary — never the amount.
- #52 Amount in words: `domain/amount-words.ts` Arabic tafqeet + English, printed on the
  voucher PDF and shown on the paper and print sheet (web + mobile); a masked amount yields
  no words.
- #53 QR print: voucher already carried a QR; now the print sheet and the paper screen
  (web + mobile) show a printable QR label from `GET /documents/:id/extras` (server-drawn
  modules, link to the paper).
- #54 Recurring papers: `recurring_papers` (migration 117) — make any paper recurring
  (weekly/monthly/quarterly/yearly, month-end clamped) from web or mobile; a 15-minute sweep
  raises one fresh draft through the ordinary create path, advances past missed slots,
  notifies the owner, and pauses a rule whose owner may no longer create that type.
- #56 Bulk approval: backend + web already existed; mobile approvals list now has tick
  selection, a confirm, one `POST /documents/bulk-approve` call and an approved-of-total
  report.

## Slice implemented 2026-12-27 (productivity: #36/#37/#49/#55/#57/#62/#63)

- #49 Setup assistant and #62 Audit export: EXISTS (see rows above).
- #36/#37/#55/#63: code landed, PARTIAL for native/operator reasons only
  (native push categories, native biometric prompt, IMAP credentials,
  WhatsApp Meta credentials/template) — detail in `docs/productivity.md`.
- #57 Offline: mobile approve/return queue landed; still PARTIAL (no
  offline reading). #48 department/person reports also strengthened with
  CSV/XLSX/PDF/JSON on `/reports`.
