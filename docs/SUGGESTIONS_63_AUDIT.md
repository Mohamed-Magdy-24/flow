# 63-suggestions audit

First audited 2026-12-27 against `main` at `4adb38b` (29/21/13), then
re-audited 2026-12-27 against the current local tree (HEAD `889e56b` plus a
large uncommitted rename/refactor working tree — `_parts/` paths cited below
may now live under named folders; statuses were re-verified by grep, not by
path). Read-only; no code was changed for this audit.

**Counts now: 55 EXISTS / 8 PARTIAL / 0 MISSING** (of 63), after the
2026-12-27 partial slice (#45/#38/#22/#21/#23), the #33/#57 slice
(micro-interactions + offline reading), the #60/#27 slice
(CSV import + optimistic document actions), the #41/#28/#46 slice
(stage permission matrix + global instant search + cycle health) and
the 2026-12-28 integrator slices at the end of this file (mobile parity
remainder, OIDC SSO, WhatsApp receipts + configuration entities + demo
submit refusal), slice A (department managers travel in the
configuration file, migration 134), slice B (mention chip/body parity
closing #34) and slice C (WhatsApp template values from web + mobile).
The three slices wrote their notes concurrently at different counts;
the integrator reconciliation at the end of this file is the one
current count. Nothing is fully MISSING: #58 moved MISSING → PARTIAL
(code-complete, disabled by default, operator IdP unproven). Several
PARTIALs are code-complete but operator/native-blocked (#36, #37, #55,
#58, #63).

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
| 23 | Smart notify | EXISTS | Summary-rich notices + per-event mutes, plus quiet hours, snooze and opt-in digest batching (#23 slices below): push/realtime held to the next local boundary for non-urgent events, row still listed, a paper awaiting your decision never batches. |

## All 63 items

| # | Item | Status | Evidence / gap |
|---|------|--------|----------------|
| 1 | Canvas templates | EXISTS | Template gallery on the cycles screen (`web/src/features/settings/CyclesPage/cycleTemplates.ts`, buttons in `CyclesAutobuild.tsx`): simple approval, payment voucher, purchase request and executive sign-off presets applied through the existing autobuild endpoint onto the board unsaved for review; a template is offered only when every role it names exists in the catalogue. Same gallery on the mobile cycle board (`cycle_template_gallery.dart`, slice at end). PDF form templates also exist (`PdfTemplatePanel.tsx`). |
| 2 | Autobuild (generate cycle) | EXISTS | `POST /admin/cycles/autobuild` (`domain/cycle-autobuild.ts`, `suggestions-routes.ts`), web `CyclesPage/CyclesAutobuild.tsx`, mobile board regenerate. See slice note below. |
| 3 | Live validation | EXISTS | Web live check plus mobile: always-on panel naming the card, red border for errors and amber for warnings on the stage/other cards (`cycleLiveIssues`). See priority table. |
| 4 | Preview | EXISTS | Web test route plus the same walk on mobile with sample values. See priority table. |
| 5 | Undo / redo | EXISTS | Web canvas history (`CanvasBoard/boardHistory.ts` + tests, toolbar + Ctrl/Cmd+Z/Shift+Z/Y); mobile board undo/redo buttons over whole-board snapshots (`CycleBoardHistoryDto`). |
| 6 | Tidy (auto-layout) | EXISTS | Tidy button on web (`CanvasBoardToolbar.tsx`/`useCanvasActions.ts`) and mobile (`tidyCycleBoard`, same geometry), undoable on both. |
| 7 | Copy cycle | EXISTS | `POST /admin/cycles/:id/copy` (`paper-extras-service/cycle-copy.ts`), web + mobile buttons, audited. |
| 8 | Node comments | EXISTS | Node `config.comments`, web `CanvasBoard/NodeComments.tsx` + count badge; mobile stage/other cards show the count and the card editor lists and adds comments (authored by the signed-in manager, capped as web); travels through save/draft/rollback/copy. |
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
| 21 | Forecast | EXISTS | Per-paper estimated completion from median decided-stage hours of the same cycle, with sample basis; null with no history (#21 slice below). |
| 22 | Waiting reason | EXISTS | The holder writes why the paper waits at the current stage; shown on the paper web + mobile, clears when the stage moves (#22 slice below). Return reason unchanged. |
| 23 | Smart notify | EXISTS | See priority table. |
| 24 | Timeline | EXISTS | Paper timeline web + mobile: `web/src/features/documents/FlowView_parts/`, `DocumentDetailPage.tsx`, `mobile/lib/features/documents/.../timeline_section.dart`. |
| 25 | Before / after | EXISTS | Audit entries carry before/after and the UI renders field-by-field changes: `backend/src/infrastructure/security/audit-hash.ts`, `web/src/features/settings/auditDetails.tsx`. |
| 26 | Autosave | EXISTS | Debounced non-sensitive form autosave, web and mobile: `web/src/shared/drafts/draft-store.ts` (`useAutosaveDraft`), `mobile/lib/features/documents/.../new_document_form_state_t_part.dart`. |
| 27 | Optimistic updates | EXISTS | Document actions optimistic on web + mobile with whole-cache rollback on refusal; only deterministic outcomes patched, server re-read on settle, idempotency keys per decision (#27 slice below). Notification prefs were already optimistic. |
| 28 | Instant search | EXISTS | Global instant search: `GET /search` matches number/summary/exact amount (Arabic digits too)/creator name/attachment name over the same visibility scope as the list (site/role/stage-matrix, denied site wins, amount+person gated by their view rules, no payload matching). Web Ctrl/Cmd+K command palette in the top bar (250 ms debounce, keyboard selection, matched-field labels); mobile top-bar search screen (300 ms debounce). Slice below. |
| 29 | Progressive loading | EXISTS | Route-level lazy loading + Suspense (`web/src/App.tsx`), skeleton rows (`web/src/design-system/components/Skeleton/`). |
| 30 | Paper-move motion | EXISTS | Flow view motion driven by document state (`web/src/features/documents/FlowView.test.tsx`, `CycleMap.tsx` animated route), motion tokens `web/src/design-system/tokens/motion.css`. |
| 31 | Loader | EXISTS | Animated loading mark (`web/src/design-system/components/FlowMark/FlowMark.tsx`, `LoadingMark` in `App.tsx`) and skeletons. |
| 32 | Themes | EXISTS | Theme + accent picker with live preview (`web/src/features/settings/ThemePicker.tsx`, `web/src/design-system/tokens/themes.css`), mobile theme cubit/palettes (`mobile/lib/core/theme/`). |
| 33 | Micro-interactions | EXISTS | Deliberate layer web+mobile, restrained, colours/themes/contrast untouched, existing Sparkline/Skeleton/Motion/useCountUp not duplicated: press feedback tokens (`--press-scale`/`Tk.pressScale`, web `.btn`/topbar, mobile `PressFeedback` + haptic tick on round-icon/lang controls, `FlowCard` scale), bell badge pop on count change (web keyed `topbar__bellcount` + count in accessible name, mobile `BadgePop` dot + semantics count), theme morph (web view-transition cross-fade in `shared/auth/theme-morph.ts`, mobile `ThemeMorphVeil` old-canvas fade), in-place confirmation (web `Button confirmed` check-draw + live region, wired to mark-all-read; mobile `InPlaceConfirmation` + `MarkAllReadButton`). No confetti/celebration by design. Tests: web `Button.test.tsx`, `theme-morph.test.ts`; mobile `micro_interactions_test.dart`. |
| 34 | Mobile parity | EXISTS | Mobile covers documents, archive, tracking, automation (workflows/canvas editing/runs), budgets (editable for the `budgets` grant, as on web), dashboards (KPIs + by-department + pending/avg by stage + cycle health + the web's charts — by department/stage/month/type — plus its CSV export through the same server download gate, and the by-department count/amount measure toggle), per-person monitoring (read-only, finance capability), settings incl. cycle board and doc-type editor (`mobile/lib/features/`). Navision modules already read/write on mobile; ETA per paper on mobile also enters receiver/lines (tax-code picker from the factory's rates, attempts listed) beside build/sign/send, through the web screen's endpoints. Mobile cycle board carries the web canvas extras: templates gallery, live validation with the offending card bordered red/amber, test-route simulation, undo/redo, tidy, copy, node-comment add with count badges, and owner initials avatar with papers-waiting workload for a named holder. Mobile-only messages/insight. Configuration transfer (export/dry-run import/apply/history) and paper permissions (per-person create/send/receive/print rights by location, route kinds per destination) landed complete through the web endpoints with pending-checker outcomes. The five settings surfaces that were the named remainder have now also landed (2026-12-28 integrator slice at end): rules builder (catalog with search + generated toggle, subject/action/resource/effect/condition/expiry/priority/note builder, why, who, history, delete; `rulesView`/`rulesManage` gate like the web guard, widening writes report pending-checker, EN/AR), ETA e-invoicing settings (factory identity + tax-code rates, secret write-only), roles admin (create/edit role bundles), the cycles list page, and the admin hub page itself. The last named remainder landed 2026-12-28: per-paper chat panel on mobile at web parity (same endpoints/gate, @mention picker, 10s poll, 4000-char/10-mention caps; edit/hide and attachment posting absent on web UI too, so absent here), reports/tools screen (setup checklist opening the exact screens + department/person/audit downloads CSV/XLSX/PDF through the same server gates), and the Guide catalogue at 51 topics EN/AR with web capability gates and exact-screen targets where a mobile route exists. The named remainder then closed 2026-12-28 (slice A, integrator-verified): desk topics open by the addressable `/desk/:view` route (allDocuments/newDocument/paperTools and approvals/documents/messages/dependentPapers/liveGraph/transferPaper all carry a Guide Open target; every one of the 51 topics now opens somewhere), the cycle board's held-by line links into the prefilled rules builder for a named stage (writers only, mirroring web's `?stepId=` arrival, which the mobile rules route also reads), and the chat mention picker folds Arabic/Latin diacritics, ranks prefix matches first and caps at eight. That integrations remainder closed 2026-12-28 (slice B, at end): mobile `/me` parsing now carries the usable-integrations count the server already sent (`integrations.usable`, scoped counts only) and the integrations/navisionLink topics — and the onboarding integrations step — open on a usable connection exactly as on web. That form-factor remainder closed 2026-12-28 (slice C, at end): typing `@` in the mobile draft opens the inline combobox above the composer (same Arabic-fold/prefix/cap-eight ranking, initials rows, nobody-matches note, arrow/Enter/Escape keys) and picking inserts `@name` into the message and names them on it, under the 4000-char/10-mention caps, EN/AR. That search remainder closed 2026-12-28 (slice C, at end): the mobile `@` search now runs across spaces like the web field's (a second word narrows, a search nobody matches reads as the sentence resumed, picking replaces the whole multi-word token), and the mobile configuration-transfer screen carries a row for every entity the file now moves. That last difference closed 2026-12-28 (slice B, at end): the web pick now also writes `@name` into the message body at the cursor, and removing the chip takes that text back out on both platforms, so chip and body text are one fact under the same 4000-char/10-mention caps (a pick past the cap refused whole). No named difference remains; the picker form factor still differs by design (separate field on web, inline `@` in the draft on mobile) with identical behaviour and result. |
| 35 | Push | EXISTS | FCM (mobile) + Web Push, queued transactionally, config-gated (nothing sends until an operator configures credentials): `backend/src/infrastructure/push/fcm-client.ts`, `web-push-client.ts`, `mobile/lib/features/push/`, `docs/PUSH_NOTIFICATIONS.md`. |
| 36 | Approve from notification | PARTIAL | `POST /notifications/:id/act` approve/return through normal lifecycle; notification list now carries `actions` + current `documentVersion` while the paper stands in review, and web + mobile notification rows decide in place with confirm/return-comment (#36 slice below). Push payload carries `category: paper_approval` + actions + locale; Android and now the Web Push service worker render Approve/Return buttons (labelled in the payload locale) that open the paper in the signed-in app to confirm, carrying `notifyAction` intent (authority/version/signature checked there; a shade/browser button never decides silently, the worker holds no credential). Web landing now consumes the intent: `?notifyAction=approve|return` opens the same confirm dialog the header button opens while the paper still offers that action, reports a stale intent (already decided/moved/not theirs, EN/AR) and strips the parameter; the notifications fallback strips it too (slice at end). Mobile landing now consumes the parsed intent the same way: the shell threads `notificationAction` into the paper, which opens the same approve/return confirm dialog the page button opens while the freshly read paper still offers that action, and reports a stale intent EN/AR (already decided/moved/not theirs/refused, or only a cached copy readable) deciding nothing (slice at end). Gap: no iOS target in repo, native/browser rendering device-unverified. |
| 37 | Biometric | PARTIAL | Android native prompt implemented with the platform BiometricPrompt, no new package (`FlowBiometric.kt`, `USE_BIOMETRIC`), wired end to end: account-security toggle (proves the prompt before enabling), cold-start lock gate with lockout and password fallback (sign-out), secure-storage flag (#37 slice below). Gap: no iOS target in repo; device-unverified. |
| 38 | Mention | EXISTS | @mention in paper chat (web picker, stored mentions, `chat_mention` notification/push, muteable); only people who can open the paper can be mentioned (#38 slice below). Mobile paper chat carries the same @mention rules in an inline combobox opened by typing `@` in the draft (folded search, prefix-first, cap eight; #34 row). |
| 39 | Internal comments | EXISTS | Per-paper chat/comments with edit, moderator hide, audit: `web/src/features/documents/ChatPanel.tsx`, `backend/src/application/chat-service.ts`. |
| 40 | Follow (paper) | EXISTS | `document_followers` (migration 117), follow/unfollow + count web + mobile, `followed_paper_update` fan-out, payload excludes amount. |
| 41 | Stage permissions | EXISTS | Per-stage view/edit matrix beyond the holder (migration 123: `view/edit_role_codes`, `view/edit_user_ids` on `workflow_steps`): applies only while the paper stands at that stage, edit implies view, never grants approve, denied site/site access/password-change still close it, prior approver of the revision cannot edit. Edited in the web cycle inspector, carried through canvas derivation, cycle copy, type editor and configuration export/import (people by email); shown on web + mobile paper view and the mobile stage card (mobile board stays read-only). Slice below. |
| 42 | Audit log | EXISTS | Hash-chained audit with before/after, admin UI: `backend/src/infrastructure/repositories/audit-repository.ts`, `audit-hash.ts`, `web/src/features/settings/AuditPage.tsx`. |
| 43 | Override | PARTIAL | Break-glass emergency view of one paper, capability-gated, notified and audited (`POST /documents/:id/break-glass`, `backend/src/domain/capabilities_parts/part_0.ts`). No force-approve / skip-stage override (automation explicitly refuses to move a paper past an open stage, `docs/AUTOMATION.md`). |
| 44 | E-signature | EXISTS | Approver draws/uploads a signature at approval, stored per stage/revision, printed on the voucher PDF: `backend/migrations/040_signatures_returns_statuses.sql`, `document-signature-repository.ts`, `web/src/features/documents/SignaturePad*` (`docs/FEATURES.md` #51). Note: drawn signature image, not a cryptographic/PKI signature. |
| 45 | One session + 2FA | EXISTS | TOTP 2FA as before, plus per-account single-session opt-in (web + mobile): turning it on ends other sessions, every new sign-in ends the previous (#45 slice below). Off by default so web+mobile can both stay signed in. |
| 46 | Cycle health | EXISTS | `GET /dashboards/cycle-health` (dashboard capability + site/department scope): per cycle return rate, weighted average stage hours, blocking stage (most pending, oldest tie-break), per-stage decided/returned/avg/pending, and a 0–100 score from real data — null until a stage has been decided, never invented. Web dashboards panel; mobile panel on the cycle board. Slice below. |
| 47 | Export | EXISTS | Dashboard CSV, documents-list CSV, document PDF export/print (`docs/FEATURES.md` #22, #41, #45; `web/src/features/dashboards/DashboardsPage.tsx`). |
| 48 | Department / person reports | EXISTS | Dashboard aggregates by department (`dashboard-service.ts` `byDepartment`, CSV export), per-person waiting/avg-decision monitoring (`monitoring-service_parts/part_0.ts`, `MonitoringPage.tsx`) and per-holder workload (#9). Separate screens, not one report builder. |
| 49 | Setup assistant | EXISTS | Setup checklist derived from real counts with percent, next step, and links to the exact page per step (`productivity/setup-assistant.ts`, `/reports` page `ProductivityPage.tsx`). Checklist, not an in-place guided form wizard. |
| 50 | Tour + skip | EXISTS | Web tour with skip/finish corner (`web/src/features/onboarding/TourFlow_parts/part_7.tsx`), mobile tour where finish and skip stamp completion the same way (`mobile/lib/features/onboarding/presentation/cubit/onboarding_cubit.dart`). |
| 51 | Demo data | PARTIAL | Env-gated seed as before, plus in-app demo data for a live installation: a top approver creates clearly marked `[Demo]` draft papers (own drafts, never submitted, types needing required fields skipped and reported) and removes them in one action from the web tools page and the mobile demo-data screen, and now toggles a demo tenant on/off (#51 tenant slice at the end): one marked demo location (`DEMO`, `sites.is_demo`, migration 126) only the people who turned it on are assigned to, demo drafts land there while it is on, turning it off removes them, unassigns everyone and deactivates it — refused while real records reference it. The demo tenant never travels in a configuration file. Demo papers also cannot be submitted into a real route: submit refuses `is_demo` drafts server-side and the paper detail offers no submit action for them (slice C, integration-proven). Remaining gap: no demo accounts, deliberately — they would be a sign-in surface. |
| 52 | Amount in words | EXISTS | Arabic tafqeet + English (`domain/amount-words.ts`), voucher PDF + paper + print sheet, web + mobile; masked amount yields no words. |
| 53 | QR | EXISTS | QR linking to the document on the voucher PDF (`backend/src/infrastructure/pdf/voucher-pdf_parts/part_1.ts`) and ETA QR payload handling (`backend/src/domain/eta/qr.ts`). |
| 54 | Recurring papers | EXISTS | `recurring_papers` (migration 117), weekly/monthly/quarterly/yearly from web or mobile, 15-min sweep raises a fresh draft, owner notified. |
| 55 | Email to paper | PARTIAL | `POST /productivity/email-paper` parses raw RFC 822, `[CDV] title` type, `key: value` fields, Message-ID idempotency, attachment files decoded and stored through the ordinary upload path, web+mobile paste screens. IMAP mailbox poller now implemented config-gated (2026-12-28 slice below): off by default, operator env host/user/password, TLS required (implicit/STARTTLS; plaintext only with explicit opt-out), unseen mail fed into the same pipeline, marked read only after the paper exists, bounded count/size, backoff, advisory-lock single-instance lease, sender must be an active account with DMARC/aligned-DKIM pass in the topmost Authentication-Results unless the operator trusts the relay, health status (configured/enabled/last poll/last error category, no secrets) for integration administrators on web+mobile. Remaining: live proof needs an operator mailbox — code-complete, operator-credential-blocked. |
| 56 | Bulk approve | EXISTS | Web: selection, confirm dialog, per-document validation, signature handling (`POST /documents/bulk-approve`, `web/src/features/approvals/ApprovalsPage_parts/part_5.tsx`, `part_6.tsx`). Mobile: tick selection + confirm + one `POST /documents/bulk-approve` with id+version per paper and an approved-of-total report (`bulk_approve_bar.dart`, `BulkApproveCubit`; landed in the 2026-12-27 slice below — this row previously said no mobile bulk approve, which was stale). |
| 57 | Offline | EXISTS | Autosaved drafts, idempotent writes, retry, mobile offline approve/return queue unchanged (`mobile/lib/features/productivity/offline_approve_queue.dart`), plus offline reading: recent papers (max 20, oversize skipped) cached in secure storage (`mobile/lib/features/documents/data/offline_paper_cache.dart`), scoped to server + active site, cleared on sign-out via the single logout funnel (`ApiAuth.onLogout`, wired in DI); a network failure reopens the cached copy stale under the existing banner naming when it was read, a server refusal (403/404/401) never serves cache. Limits: document payload only — attachments, custody/trail and list/home sync are not cached. Tests: `mobile/test/offline_paper_cache_test.dart`. |
| 58 | Active Directory / SSO | PARTIAL | OIDC authorization-code + PKCE single sign-on implemented end to end and disabled by default (slice B, 2026-12-28): discovery with exact-issuer check, asymmetric ID-token verification against provider JWKS, verified-email linking to an existing active account only (never provisions, never grants a role; subject is the identity after first link), TOTP still owed after SSO, single-use hashed state + binding cookie (web) / binding secret claim (mobile), sealed PKCE verifier, migration `133_oidc_sso.sql`, web + mobile sign-in buttons shown only when the operator enabled a provider, operator setup in `docs/SSO_OIDC.md` (Entra/Google Workspace/Keycloak/Okta). No LDAP and no SAML. Remaining: code-complete but operator-IdP-unproven — no real provider tenant has signed anyone in yet. |
| 59 | Tenant copy | PARTIAL | Configuration export/import with dry-run preview moves configuration between installations, now including the auto-archive policy (#59 slice below); automations now travel in the file (natural keys, webhook secrets stripped, landing paused as drafts; migration 125 also fixes the change-ledger check that rolled back applied imports), and so do the ETA tax codes each factory invoices with (rates/names/active by factory code; the issuer profile and its sealed secret never travel; migration 128 widens the change-ledger entity check) and the role definitions with their capability bundles (names/flags/claim scope/default/sort order; `is_system` never travels, widening bundles wait for a checker, top-approver/all-factories raises clamp for a non-Administrator importer, unknown capabilities drop with a warning; migration 129) and the paper permissions each person holds (create/receive/print by factory, send by route, by email and factory codes; additive like every grant, a new right waits for a checker, unknown person/factory and the demo tenant skip with a warning; migration 130; slice at end) and, since 2026-12-28, delegations (live manual non-paper-scoped only, by email), manual access rules (natural keys, condition id-facts translated; paper-scoped/demo/expired/untranslatable excluded at export, code conflicts skipped never rewritten), recurring papers (land paused) and saved filters (shares by email/role/factory codes) — migration 131, no ids/secrets, maker-checker classification per item — and, since 2026-12-28 (slice C), outbound destinations (landing pending, never approved; an existing row is left exactly as it stands), separation-of-duties rules (strengthen-only: a file can never weaken or disable a rule) and notification quiet hours (only for an account this installation has, never overwriting a snooze) — migration 132 widens the change-ledger entity check — and, since 2026-12-28 (slice C), the notification mutes themselves (additive only: a file can mute, never unmute; only for an account this installation has; the authority/security alerts — awaiting action, escalation, break-glass, and the access and privilege-change events — never travel in either direction, so a file can never silence them; recorded under the notification-prefs entity, no new migration) — and, since 2026-12-28 (slice A), each department's manager by email (absent in an older file leaves the assignment alone, explicit null clears it; import lands only on an existing active account with access to the department's factory — missing, inactive or outside-factory managers skip with a warning, standing manager untouched, never creating/activating an account or granting a factory/role to fit; naming a manager is a maker-checker expansion, swapping one waits as unclassifiable, clearing lands at once; the demo tenant's departments never travel in either direction; migration 134 widens the change-ledger entity check, web+mobile report row EN/AR) — and there is no in-product tenant clone (tenancy is quota/RLS groundwork, `backend/migrations/104_tenant_quotas_rls_phase2.sql`). |
| 60 | Import | EXISTS | CSV/XLSX import of accounts and papers with dry-run preview, per-line errors, role gating, audit and formula-injection safety, web + mobile (#60 slice below), beside archive-zip and configuration import; text-layer PDF tables import through the same endpoint backend-side (PDF slice at the end; web/mobile file pick not yet wired to it). |
| 61 | Archive policy | EXISTS | Configurable auto-archive-after-days rule plus manual/scheduled filing, audited: `backend/src/application/archive-policy-service.ts`. |
| 62 | Audit export | EXISTS | `GET /audit-log/export?format=csv|xlsx|pdf|json` (admin.audit, site-scoped, 5,000-row cap, formula-injection safe), buttons on `/reports`. |
| 63 | WhatsApp | PARTIAL | Manual `wa.me` send works web + mobile (mobile screen with server status, native wa.me-only link opening, #63 slice below; its EN/AR strings were missing from the ARB catalogue and rendered as raw keys — added); Meta Cloud API auto-send implemented but gated on operator `WHATSAPP_ACCESS_TOKEN`/`WHATSAPP_PHONE_NUMBER_ID`/`WHATSAPP_TEMPLATE_NAME`, now also announcement-capability-gated and audited (everyone else gets the manual link), unproven until real credentials + approved template exist. The bundled compose now passes `WHATSAPP_*` through and `.env.example` documents them (before, an operator setting them changed nothing in the bundled deployment), and the web Guide has a WhatsApp entry naming the manual link and the operator gaps (slice at end). Delivery receipts landed 2026-12-28 (slice C): Meta's signed webhook (verify-token handshake, app-secret HMAC over the raw body, unsigned/unconfigured refused) records sent → delivered → read / failed monotonically per provider message id with the recipient stored masked (migration 132), and announcement senders see recent deliveries with masked recipients and Meta error codes on the web tools page and, since 2026-12-28 (slice B, at end), on the mobile WhatsApp screen through the same endpoint/gate (hidden for anyone the server refuses, EN/AR, refreshed after an automatic send). Template values landed 2026-12-28 (slice C, at end): the approved template's body variables are entered one per line on web + mobile and carried in order (before, both screens hardcoded `parameters: []`, so a template with variables could never send from the UI and the free-text message silently went only to the manual link). Still unproven against real Meta credentials/template and a live webhook. |

## Remaining gaps by priority (the 8 PARTIALs; reconciled 2026-12-28)

Effort: S = under a day, M = 1–3 days, L = over 3 days / architectural.
"Operator" = blocked on credentials/native approval, not code.

| Pri | # | Item | Status | Gap | Effort |
|-----|---|------|--------|-----|--------|
| P1 | 58 | Active Directory / SSO | PARTIAL | OIDC SSO code-complete, disabled by default; live proof needs an operator IdP tenant. No LDAP/SAML. | S (operator IdP) |
| P1 | 36 | Approve from notification | PARTIAL | Act endpoint, in-list decide, push category + Android/Web buttons opening the confirm dialog, web + mobile intent consumption done; native/browser rendering device-unverified, no iOS target. | S (native check) |
| P1 | 37 | Biometric | PARTIAL | Android native prompt + lock gate done, no new package; no iOS target, device-unverified. | S (native check) |
| P2 | 43 | Override | PARTIAL | Break-glass view exists; no force-approve/skip-stage (deliberate — needs Magdy decision, compromised-admin model). | M (decision first) |
| P2 | 55 | Email to paper | PARTIAL | Parser endpoint, attachment storage and config-gated IMAP poller done; live proof needs an operator mailbox. | S (operator mailbox) |
| P2 | 63 | WhatsApp | PARTIAL | Manual wa.me works; auto-send with template values from web/mobile + delivery-receipt webhook + delivery lists implemented, unproven without Meta credentials/template/live webhook. | S (operator) |
| P3 | 51 | Demo data | PARTIAL | In-app demo drafts + demo tenant toggle + submit refusal done; no demo accounts (deliberate sign-in surface). | S (decision) |
| P3 | 59 | Tenant copy | PARTIAL | Config export/import with dry-run incl. destinations/SoD/quiet hours/mutes (authority alerts excluded) and department managers by email; no in-product tenant clone. | L |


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

## Slice implemented 2026-12-27 (secret columns + #1)

- Secret columns (migration 119): credential columns whose readers all live
  in infrastructure repositories are now write-only for the runtime role
  `flow_app` — table SELECT replaced by per-column SELECT excluding
  `users.password_hash`, `refresh_tokens.token_hash`, `setup_code.code_hash`,
  `user_totp.secret_sealed`/`pending_secret_sealed`,
  `totp_recovery_codes.code_hash`, `totp_login_challenges.token_hash`,
  `automation_webhook_tokens.token_hash`, `push_subscriptions.sealed`,
  `push_deliveries.lease_token` and `eta_issuer_profiles.client_secret_sealed`.
  Legitimate reads go through SECURITY DEFINER accessors that re-check the
  pinned context (system for auth/webhook/dispatch lookups, self-or-system
  for per-account secrets, site scope for the ETA secret) and fail closed.
  `flow_rls_apply` re-applies the restriction after its grant, so a later
  ALTER TABLE cannot re-open a secret column, and a newly created table with
  a credential-shaped column is restricted at creation. Still readable by
  `flow_app`, deliberately, until their application-layer readers move
  behind accessors: `integration_tokens.token_hash`,
  `integration_sources.secret_cipher`, `integration_endpoints.secret_cipher`,
  `portal_connections.secret_cipher`. Integrity hashes and avatar/signature
  images are not credential material and stay readable.
- #1 Canvas templates: EXISTS (see row above). Template names are inline
  EN/AR in `cycleTemplates.ts`; moving them into the locale files is a
  follow-up for whoever owns `web/src/i18n`.
- Remaining PARTIALs not touched by this slice, with their blockers:
  #58 SSO (operator IdP choice), #45 one-session (login enforcement in the
  application layer), #38 chat mentions (documents UI + chat service),
  #23 digest/quiet-hours/snooze (notification fan-out enforcement),
  #36/#37 native push categories / biometric prompt (native), #21 forecast
  and #22 waiting reason (document detail surfaces), #28 global search
  (app shell), #41 stage permission matrix and #43 force-approve override
  (security design / Magdy decision), #46 cycle health (dashboard surface),
  #55 IMAP poller (operator mailbox), #60 CSV/Excel import, #63 WhatsApp
  auto-send (operator Meta credentials), #27 optimistic document actions,
  #33 micro-interactions, #34 mobile parity, #51 in-app demo tenant,
  #57 offline reading, #59 in-product tenant clone.

## Slice implemented 2026-12-27 (#45/#38/#22/#21/#23)

Migration `120_suggestions_partial.sql`. Counts move 42/20/1 → **47/15/1**.

- #45 One session: per-account opt-in (`users.single_session`, off by
  default — the same person signs in on web and mobile, so enforcing it for
  everyone would sign them out of one whenever they use the other).
  `GET/PUT /me/single-session`; turning it on ends every other session at
  once (access tokens included), and enforcement inside `AuthService.issue`
  means password login, the TOTP code step, password change and refresh all
  re-assert it. Toggle on web Security card and mobile account sessions.
- #38 Mention: `POST /documents/:id/messages` takes `mentionUserIds` (max
  10); each mentioned person must be able to open the paper or the post is
  refused, so a mention can never leak a paper. Mentions are stored
  (`chat_message_mentions`), returned on the message, and notified as
  `chat_mention` (push-labelled, muteable) instead of the generic
  `chat_message`. Web chat composer picks people from the directory and
  shows mention chips; mobile has no paper chat, but the notification and
  its mute row reach it.
- #22 Waiting reason: `PUT /documents/:id/waiting-reason` — only the person
  who may decide the current stage (the detail read's own approve rule,
  delegation/quorum included) can write or clear it. Stored on the step
  instance, so it clears itself when the stage moves; detail carries
  `waitingReason {reason, byName, at}` (name obeys viewHandlers masking).
  Web shows it with an editor for the holder; mobile shows it.
- #21 Forecast: detail `forecast {estimatedAt, remainingHours, samples,
  stages}` from median decided-stage hours of the same cycle
  (`domain/paper-forecast.ts`): what is left of the current stage's median
  after the time already waited, plus later stages' medians, with a
  cycle-wide fallback for a stage with no history. No decided stage → null,
  never an invented date. Shown web + mobile with its sample basis.
- #23 Quiet hours/snooze: `notification_quiet_hours` (daily window in the
  account's time zone, crossing midnight supported) plus `snoozed_until`.
  Enforcement is in the notification fan-out SQL: the row is always stored
  and listed, push deliveries are delayed to the hold's end, and the
  realtime ping is held with them. Settings on web (Notification
  preferences) and mobile (same screen); snooze 1 hour / until tomorrow
  07:00 / off. Still no digest/batching — that part of "smart" remains
  unbuilt, and the row above says so.

Tests: backend unit `suggestions-partial.test.ts` (quiet window/time zone/
snooze, forecast sums/fallback/no-history), integration
`suggestions-partial.test.ts` (holder-only waiting reason + forecast
appears with history, mention notified + leak refused, snooze delays push
but not the row, single-session ends others and a new sign-in ends the
previous), web `PaperProgressBlocker.test.tsx` render, mobile
`suggestions_partial_dto_test.dart`. Remaining PARTIALs are the operator/
native/decision-blocked and larger items listed above (SSO, native push
categories/biometric, IMAP, WhatsApp credentials, force-override decision,
stage-permission matrix, global search, cycle health, CSV import,
optimistic actions, mobile parity, demo tenant, tenant clone).

## #33/#57 slice (2026-12-28, local)

- #33 Micro-interactions: press feedback, bell badge pop, theme morph
  and in-place confirmation on web and mobile, token-driven
  (`--press-scale`/`--badge-pop-scale`/`--duration-theme-morph`/
  `--duration-confirm`; `Tk.pressScale`/`badgePopScale`/`easeSpring`),
  transform/opacity only, colours/themes/contrast preserved, no
  duplication of Sparkline/Skeleton/Motion/useCountUp/count-up, no
  confetti. Accessible names/live regions carry the meaning.
- #57 Offline reading: recent papers cached in mobile secure storage,
  server+site scoped, cleared on sign-out, stale banner on the cached
  copy, server refusals never served from cache; offline
  approve/return queue unchanged. Attachments/list sync not cached.

Tests: web `Button.test.tsx` + `theme-morph.test.ts` (+ i18n parity,
tsc clean); mobile `micro_interactions_test.dart` +
`offline_paper_cache_test.dart` (+ polling/productivity/app/design
targeted, analyze clean on touched areas).

## Slice implemented 2026-12-28 (#60/#27)

Counts move 49/13/1 → **51/11/1**.

- #60 CSV import: `POST /csv-import {kind, csv, dryRun}` mirroring the
  configuration import's dry-run pattern, reusing the archive manifest's
  CSV parser. Preview is the whole validation with nothing written;
  commit re-validates, writes the rows that pass and reports the rest
  per line (one bad row never blocks its neighbours), capped at 500
  rows / 1 MiB. Accounts (`email,full_name[,job_title,locale,site_code,
  department_name]`) need `admin.userRoles` and arrive **disabled,
  standard role only, no factory/type grants, unusable random password**
  — the configuration-import pattern, so an import can never widen
  access or bypass the maker-checker access screen; a `password` column
  is refused outright. Papers (`type_code,site_code,summary[,amount,
  currency,field_<key>…]`) arrive as the importer's **own drafts**
  through the ordinary create path, so type/factory/paper-right grants
  and form-schema validation (required fields, number coercion,
  reference fields refused) are re-checked per row; a commit
  Idempotency-Key derives a per-row key so a retry replays instead of
  drafting twice. Formula-leading text cells are stored apostrophe-
  neutralised (OWASP), the same neutralisation the CSV export applies,
  with a per-row warning. Both commits audit as one `csv_import` entry
  plus the per-account/per-paper entries. Web: `/settings/csv-import`
  (file or paste, preview table with per-line errors, commit the ready
  rows; admin-hub + Guide entries, EN/AR). Mobile: drawer entry with
  file pick or paste, same preview/commit. No .xlsx parser — a
  spreadsheet is saved as CSV first, which the screens say by naming
  the columns.
- #27 Optimistic updates: web document actions (approve/return/submit/
  receive/relay/purchase/pay/cancel/withdraw) patch the detail cache
  and drop the paper from inbox/pipeline lists the moment the decision
  is sent, close the dialog, and restore the exact previous caches on
  refusal before re-reading the server's copy on settle. Only what the
  action guarantees is patched — decision buttons clear, a quorum vote
  counts, deterministic statuses are named; approve never guesses the
  next stage or terminal state (branches may skip, the last stage may
  end at purchasing). Each decision now carries an idempotency key
  (action + version, cleared on success), so a retry replays instead
  of deciding twice — the discipline mobile already kept. Mobile
  approve/return do the same through the cubit (optimistic copy,
  whole-copy rollback, silent live ticks suppressed while a decision
  is in flight so they cannot resurrect the buttons).

Tests: backend unit `csv-import.test.ts` (headers, password column
refused, duplicates, formula neutralisation, amount/currency/fields),
integration `csv-import.test.ts` (preview writes nothing, commit
creates a disabled standard account with department and no grants,
re-commit creates nobody twice, non-admin refused, papers draft
formula-safe under the importer's grants with idempotent retry, audit
entry), web `optimisticDocument.test.ts` + `CsvImportPage.test.tsx`
(+ i18n parity/missing/translations-used, tsc + eslint clean on
touched files), mobile `document_optimistic_test.dart` (approve shows
at once, rolls back whole on refusal; return status) + polling/l10n
targeted, analyze clean on touched areas.

## Slice implemented 2026-12-28 (#41/#28/#46)

Counts move 51/11/1 → **54/8/1**. Migration `123_stage_permissions.sql`.

- #41 Stage permission matrix: each runtime stage carries view/edit role
  codes and named people (`domain/stage-permissions.ts`, max 20 per list,
  malformed matrices refused, unknown/inactive roles and people refused on
  save). Enforcement is one rule everywhere: list/search visibility SQL,
  `canOpenDocument` (attachments/chat/links inherit), detail
  `currentStagePermissions`/`myStageAccess`/`actions.edit`, and
  `PATCH /documents/:id` content edit for named editors (field rules and
  route-held checks unchanged; editing never decides and is audited as a
  stage edit). Changing the matrix versions the cycle like a route change,
  so in-flight papers keep the version they started with. Web: matrix
  editor in the cycle inspector (role checkboxes + people picker) and a
  stage-access line on the paper; the document-type editor round-trips the
  matrix (and quorum) instead of dropping them. Mobile: matrix lines on
  the cycle stage card (roles named, people counted — ids are not names)
  and the same stage-access line on the paper; editing stays on web, as
  the mobile board is read-only by design.
- #28 Global instant search: `GET /search?q=&limit=` (2–80 chars, limit
  1–20) over number, summary, exact amount (Latin/Arabic digits, grouping
  commas; partial amounts do not match), creator name and attachment file
  name, ranked exact-number → number-prefix → recently updated. Scope is
  the list's own visibility (own/department/site/holder/stage matrix plus
  shares, denied site still wins, active-site header checked); creator
  matching needs `documents.viewCreator` or searching your own paper, and
  amount matching is skipped entirely under an amount deny rule, so search
  cannot oracle hidden fields. Amount/creator are masked in the DTO under
  the same rules as the list. Web: top-bar button + Ctrl/Cmd+K palette,
  250 ms debounce, arrow/Enter selection, matched-field labels. Mobile:
  top-bar search entry and screen, 300 ms debounce, tap opens the paper.
- #46 Cycle health: `GET /dashboards/cycle-health?months=6`, same
  capability and site/department-manager scope as the dashboard summary.
  Window is papers submitted in the window plus everything still pending,
  so stuck papers never age out. Per cycle: submitted/pending/decided,
  return rate (returned/submitted, basis shown), weighted average stage
  hours, blocking stage, per-stage rows, and a score (`domain/
  cycle-health.ts`: 100 minus up to 40 for returned-decision share, 30
  for average stage time past 24 h (full at 96 h), 20 for the oldest
  pending past 48 h (full at 240 h)). No decided stage → score null and
  the UI says so. Web panel on dashboards; mobile panel on the cycle
  board (hidden without dashboard access).

Tests: backend unit `stage-permissions-search-health.test.ts` (matrix
parse/view/edit/signature, amount parsing incl. Arabic digits, health
score/null/blocking) + architecture; integration
`suggestions-stage-search-health.test.ts` (outsider refused before the
matrix, viewer opens but cannot edit/approve, named editor edits content
only at the same stage, canvas save derives + reads back the matrix and
refuses an unknown role, search by summary/number/amount/person/
attachment with cross-factory leakage refused, health 403 for employee
and blocking stage from a real paper for CFO) plus canvases/dashboards/
configuration-transfer/cycle-versioning; web `GlobalSearchPalette.test`
(Ctrl+K, debounce, matched fields), dashboards/AppShell/doc-type-editor/
i18n parity+missing, tsc + eslint clean on touched files; mobile full
`flutter analyze` clean. Local only: not pushed, not on main, no CI or
deployment claim.


## Slice implemented 2026-12-28 (the 8 PARTIALs)

Counts unchanged: **54 EXISTS / 8 PARTIAL / 1 MISSING**. Every partial
advanced by its implementable part; none honestly closes, because each
remaining gap is operator credentials, a missing iOS target, an
architectural tenant model, or a decision only Magdy can take (#43).
No new packages, no operator credentials, colours/themes/contrast
untouched (existing tokens/components only).

- #34 Mobile parity: per-person monitoring screen on mobile (read-only,
  year arrows, finance `reports.monitoring` capability gates the drawer
  entry; budgets/dashboards were already on mobile). Remaining web-only:
  Navision modules and ETA invoicing.
- #36 Approve from notification: notification list carries `actions` +
  current `documentVersion` while the paper stands in review; web and
  mobile notification rows approve/return in place (confirm dialog,
  return comment) through the same lifecycle checks. Push payload now
  carries `category: paper_approval`/`actions` (it never did, which is
  why native buttons could not render) and Android renders
  Approve/Return buttons opening the paper in the signed-in app to
  confirm — a shade button never decides silently (signature/version).
  Remaining: no iOS target in repo, native rendering device-unverified.
- #37 Biometric: Android native platform BiometricPrompt (no package),
  `USE_BIOMETRIC`, account-security toggle that proves the prompt before
  enabling, cold-start lock gate with lockout and password fallback
  (sign-out), secure-storage flag. Remaining: no iOS target in repo,
  device-unverified.
- #43 Override: **blocked, untouched.** Break-glass view exists;
  force-approve/skip-stage remains a Magdy decision under the
  compromised-admin model, as previously audited.
- #51 Demo data: in-app demo drafts for a live installation — top
  approver creates marked `[Demo]` drafts (own, never submitted, types
  needing required fields skipped/reported) and removes them in one
  action, web tools card. Remaining: no demo tenant/accounts.
- #55 Email to paper: attachment files decoded (base64/quoted-printable,
  count/byte bounded, RFC 2047 filenames) and stored through the ordinary
  upload path (policy/capability/audit), refusals reported per file,
  replay stores nothing twice. Remaining: IMAP poller needs operator
  mailbox credentials.
- #59 Tenant copy: auto-archive policy now travels in the configuration
  file (export, dry-run counts, apply, web entity label; older files
  leave it alone). Remaining: automations not in the file, no in-product
  tenant clone.
- #63 WhatsApp: mobile send screen (server status, manual wa.me link
  opened natively, wa.me-only link channel); automatic company-number
  sending is now announcement-capability-gated and audited, everyone
  else receives the manual link. Remaining: Meta credentials/template
  are the operator's.

Tests: backend unit productivity + push-notifications (27) incl. new
multipart-attachment decode and push category expectations, backend +
web tsc clean, eslint clean on touched files, web i18n/notifications/
productivity (26), mobile analyze clean on touched areas, mobile
productivity/shell-dtos/push/document-filters targeted green, l10n
regenerated (EN/AR). New backend integration file
`suggestions-partials-8.test.ts` covers #55 stored+replay, #36
list-actions+act, #51 gate/create/remove, #63 manual-only, #59 archive
policy round-trip — written but **not run**: the embedded-Postgres
harness cannot spawn `initdb` in this environment (EACCES, twice), so
these five are unproven until the harness runs. Local only: not pushed, not on main, no CI or
deployment claim. Pre-existing architecture debt not from this slice:
`csv-import-service.ts`, `automation-service/webhook-secrets.ts` and
`productivity/xlsx-import.ts` exceed the 200-line cap in the working
tree.

## Slice implemented 2026-12-28 (partials, second pass)

Counts unchanged: **54 EXISTS / 8 PARTIAL / 1 MISSING**. No partial
honestly closes: #34 still lacks ETA receiver/line entry on mobile,
#43 force-approve remains a Magdy decision under the compromised-admin
model (not implemented unilaterally), #51 demo tenant/accounts would
create a sign-in surface, #59 still has no in-product tenant clone, and
#36/#37/#55/#63/#58 remain native/operator-blocked as before. Colours/
themes/contrast untouched; no new packages; no push.

- #59 Tenant copy: automations travel in the configuration file
  (`domain/configuration-automations.ts`,
  `application/configuration-automations.ts`): owner/acting by email,
  factory by code, definition ids rewritten to natural keys
  (`user:`/`site:`/`workflow:`), webhook secret/header values stripped
  (names listed, import warns to re-enter before publishing), landing
  always paused with a draft version — a file can never switch an
  automation live, and an existing live workflow keeps its live version.
  Web report gains the Automations entity (EN/AR). Found and fixed while
  proving it: migration `125_config_transfer_entities.sql` — the change
  ledger's entity CHECK never learned `archive_policy`, so every applied
  import of an exported file rolled back with a 422.
- #34 Mobile parity: ETA panel on the mobile paper
  (`paper_eta_panel.dart` + cubit/DTO, capability-gated
  `documents.etaInvoice`/`documents.etaSubmit`): profile/receiver/lines/
  document state, build/sign/send through the same endpoints as web.
  Receiver/line entry remains web and the panel says so. Navision
  modules were already read/write on mobile (audit row corrected).
- #55 Email to paper: two real bugs fixed and proven — the email payload
  (metadata + lowercased keys) violated the strict form schema, so types
  with required fields refused every email paper; payload now maps onto
  the type's fields (`email-payload.ts`). Replay re-stored attachments
  (string vs number byteSize); fixed.

Tests: backend unit `configuration-automations.test.ts` (3) +
architecture, backend + web tsc clean, eslint clean on touched files,
web i18n parity/missing/translations-used (18), mobile analyze clean on
touched files, mobile `paper_eta_dto_test.dart` (2), l10n regenerated
(EN/AR). Integration `suggestions-partials-8.test.ts` now actually runs
(embedded Postgres as the `postgres` user after path-permission fixes):
**6/6 passed**, including the previous slice's #36/#51/#63 and both #59
round-trips — the earlier "written but not run" caveat is retired.
Local only: not pushed, not on main, no CI or deployment claim.

## Slice implemented 2026-12-28 (partials, third pass: #36/#55/#51)

Counts unchanged: **54 EXISTS / 8 PARTIAL / 1 MISSING**. None of the three
honestly closes: #36 still has no iOS target and native/browser button
rendering is device-unverified, #55 still has no IMAP poller (operator
mailbox credentials), #51 still has no demo tenant/accounts (a sign-in
surface). Colours/themes/contrast untouched (existing tokens/components
only); no new packages; mobile documents and backend import files untouched;
no push.

- #36 Approve from notification: the Web Push service worker
  (`web/public/push-sw.js`) now renders Approve/Return action buttons on a
  `paper_approval` push — it previously ignored the payload's
  category/actions entirely, so browser notifications had no buttons while
  Android did. Buttons are labelled in the payload locale (push data now
  carries `locale`, `backend/src/domain/push.ts`), only the two known
  actions are honoured, and a tap opens the paper in the signed-in app with
  `?notifyAction=approve|return` intent to confirm there; the worker holds
  no credential and never calls the API, so a button never decides silently.
  Mirror helpers `pushNotificationActions`/`notificationActionPath` in
  `web/src/shared/push/web-push.ts` are unit-tested.
- #55 Email to paper: mobile screen (`email_paper_screen.dart`, drawer
  entry) pastes a raw email to the existing `POST /productivity/email-paper`
  and reports created vs replayed plus stored/refused attachment counts —
  the web tools page was the only surface. Server rules unchanged (sender
  must be your own address, Message-ID dedupe, upload policy per file).
- #51 Demo data: mobile screen (`demo_data_screen.dart`, drawer entry)
  shows the demo-draft count and creates/removes them through the existing
  `/admin/demo-data` endpoints; non-approvers see the refusal, skipped
  types are named. Also fixed while there: the mobile WhatsApp screen's
  EN/AR strings (#63) were absent from the ARB catalogue, so it rendered
  raw keys; all 26 new keys (WhatsApp + email + demo) added EN/AR,
  `flutter gen-l10n` + lookup regenerated.

Tests: backend unit push-notifications (15, locale in exact payload
expectations) + tsc + eslint clean on touched files; web
`web-push.test.ts` (8, action buttons/locale/intent path) + tsc + eslint
clean; mobile `productivity_test.dart` (12, email/demo result DTOs),
analyze clean on touched areas. Local only: not pushed, not on main, no CI
or deployment claim.

## Slice implemented 2026-12-28 (#60 PDF import, backend only)

Counts unchanged: **54 EXISTS / 8 PARTIAL / 1 MISSING** (#60 was
already EXISTS; this widens its file sources). No new package, no
colour/theme change, backend only — the web/mobile import screens do
not offer a PDF pick yet, so this is not an end-to-end surface until
they send `pdfBase64`.

- `POST /csv-import {kind, pdfBase64, dryRun}` beside `csv` and
  `xlsxBase64` (strict union: exactly one source), same 1 MiB file
  cap, 500-row cap, dry-run preview, per-line report, formula
  neutralisation, idempotency-key replay for papers and one
  `csv_import` audit entry with `format: 'pdf'`. Accounts still need
  `admin.userRoles` — checked before extraction, so an account that
  may not import accounts never starts a PDF parse — and arrive
  disabled/standard/no grants; papers are the importer's own drafts
  through the ordinary create path.
- Extraction reuses what the server already trusts: poppler
  `pdftotext -layout` (in the image for archive text extraction;
  15 s timeout, output capped) with the in-process pdf-lib reader
  from form inspection as fallback where poppler is absent. Layout
  text is rebuilt into the import table
  (`application/productivity/pdf-import.ts`): the header row must
  name the import columns (`type_code, site_code, summary, …` /
  `email, full_name, …`, spaces read as underscores, `field_<key>`
  case kept); title lines before it, repeated per-page headers and
  page numbers are dropped; cells split on tabs, pipes or 2+ spaces,
  or the whole text may be comma-separated.
- Exact limits/blockers: **text-layer PDFs only** — a scanned/image
  PDF is refused by name (no OCR import; the archive OCR path is not
  reused here), as are encrypted/damaged files, non-PDF bytes, more
  than 100 pages and a table with no recognisable header row. A
  wrapped cell is not merged back: its continuation line reports as
  its own row error in the preview. The pdf-lib fallback cannot
  decode CID fonts without a readable encoding and refuses such
  output by name; pdftotext (the shipped image) reads those via
  ToUnicode. One old paper per PDF (free-form layout, no column
  header) is not imported — the table header is the contract, same
  as CSV/XLSX.

Tests: backend unit `pdf-import.test.ts` (7: layout/pipe/comma
reconstruction, title/repeated-header/page-number dropping, header
normalisation, no-header/no-text refusals, generated table PDF
through both pdftotext and the pdf-lib fallback into the paper
validation, non-PDF/blank/damaged refusals, shared byte cap);
integration `csv-import.test.ts` 5/5 as the `postgres` user (PDF
papers preview → commit → idempotent retry → draft + `format:'pdf'`
audit, non-PDF 422, accounts gate 403 before parsing; also fixed
that file's pre-existing audit-ordering column `created_at` → `seq`
and 400 → 422 expectations). Backend `tsc --noEmit` and eslint on
touched files clean; architecture test green (all touched files
≤200 lines). Local only: not pushed, not on main, no CI or
deployment claim.


## Slice implemented 2026-12-28 (#34 ETA entry on mobile + payload)

Counts unchanged: **54 EXISTS / 8 PARTIAL / 1 MISSING** (#34 stays
PARTIAL: budgets are read-only and automations view/runs on mobile,
by design so far; this closes its named ETA gap). No operator
credentials, no new package, colours/themes/contrast untouched
(existing tokens/components/strings only), CsvImport files untouched,
no push.

- #34 Mobile parity: the paper e-invoice panel on mobile now enters
  the receiver and lines, not only shows them. Receiver type/id/name,
  invoice date, governate/city/street/building/postal code, payment
  terms; lines with description, item code, EGS/GS1, unit, quantity,
  unit price, discount and a tax picker fed by the paper factory's
  configured rates (`GET /eta/tax-codes?siteId=`), add/remove line,
  save through `PUT /documents/:id/eta` — the web screen's endpoint,
  so capability, editable-state (draft/returned paper, writer or
  finance), tax-code-configured and signed-document rules stay the
  server's. Entry is offered only where the server can accept it
  (profile configured, paper draft/returned, no signed document);
  address/line details the phone does not edit (floor/room/landmark,
  discount amount, fixed tax, internal code) are carried through a
  phone save untouched. Past submission attempts are listed
  (`GET /documents/:id/eta/attempts`). The "entry on web" note is gone.
- Payload boundary (same slice): ETA parsing moved out of
  presentation into `documents/data/dtos/paper_eta_dto.dart` behind a
  typed `PaperEtaRepository` (domain entities `PaperEta`/`EtaReceiver`/
  `EtaLine`/`EtaTaxCode`/`EtaAttempt`, draft body typed); the cubit
  no longer touches a payload. `ApiClient.getListDto` added at the
  core boundary for bare-list answers (tax codes, attempts). Twelve
  production-dead presentation payload factories removed (shell
  account/site/capabilities, effective capabilities, document
  type/site, document capabilities, home account, account profile,
  capability, doc-type summary/person) — each had a typed alternative
  already in production use; tests moved to those typed paths.
  Payload count **256 → 244**, ratchet baseline lowered 262 → 244.

Tests: mobile analyze clean on touched areas; targeted tests 70
passed (`paper_eta_dto` 5 incl. draft-body/attempts/tax-code parsing,
`paper_eta_entry_form` widget save, `shell_dtos`, `new_document_dtos`,
`settings_users_dto`, `document_dtos`, `home_view_dto`, `home_counts`,
`home_missing_data`, `settings_account_dto`,
`settings_capabilities_dto`, `settings_doc_types_dto`).
`tool/audit_counts.py` green at payload 244; architecture guard has
no finding in touched files (pre-existing/parallel findings remain:
CsvImportPage, notifications, monitoring BlocBuilder, biometric/demo
StatefulWidgets, admin_repository_impl, cycle_graph_test, web-push).
Local only: not pushed, not on main, no CI or deployment claim; ETA
entry is unproven against a live Tax Authority profile until Magdy's
live test, like the rest of ETA.

## Slice implemented 2026-12-28 (partials, fourth pass: #51 demo tenant)

Counts unchanged: **54 EXISTS / 8 PARTIAL / 1 MISSING**. #51 stays
PARTIAL on the audit's own gap definition: the demo tenant/toggle half
is done, demo accounts remain absent deliberately (a sign-in surface).
#59 in-product tenant clone was assessed and not chosen: cloning a
location would copy departments, budgets and access grants (privilege
and money), where the demo tenant is an empty marked location. #43
(decision) and #58 (operator IdP) untouched. Colours/themes/contrast
untouched (existing tokens/components only); no new packages; no push.

- #51 Demo tenant: migration `126_demo_tenant.sql` (`sites.is_demo`,
  `documents.is_demo`). `POST /admin/demo-data` gains
  `tenant_on`/`tenant_off` beside create/remove, same top-approver gate
  (`admin.configTransfer`), audited (`demo_tenant` enable/disable).
  Turning on creates/reactivates the `DEMO` location, assigns the caller
  with the default paper rights (create/print) any location grant
  carries; a real location already coded `DEMO` is never adopted.
  While on, demo drafts are created there (a caller who has not joined
  is told to turn it on first, so demo papers never leak back into a
  real location); while off, the previous own-location behaviour stays.
  Turning off removes the caller's demo drafts in it, clears paper
  rights/assignments/numbering counters and deactivates it (the row
  stays for the append-only audit log), refused unchanged while real
  records reference it — judged from the foreign-key catalogue, with
  generated access rules (derived from the cleared grants) and audit
  history excluded and manual rules counted. Web tools card and mobile
  demo screen show the tenant state with a turn on/off button (EN/AR).
- Found and fixed while proving it: demo drafts could never be created
  at all — the `{demo: true}` marker rode in the form payload and the
  strict payload validator refused it for every type, and the old test
  never asserted a draft was created. The marker is now
  `documents.is_demo`, set only by the demo-data action (the HTTP create
  body is strict and cannot carry it), and a demo paper never fires
  automations. Also fixed: the mobile WhatsApp/email/demo strings from
  the third pass were absent from the ARB catalogue in this tree (raw
  keys on screen); all 30 keys added EN/AR (`part_21.arb`), l10n +
  lookup regenerated.
- The demo tenant never travels (#59 file): configuration export
  excludes the demo location, its departments, assignments, scoped
  capability overrides, budgets and demo-scoped automations; the setup
  assistant does not count it as setup.

Tests: backend tsc + eslint clean on touched files, architecture unit
(5, file caps held), integration `suggestions-partials-8.test.ts`
**6/6** as the `postgres` user — #51 now asserts a draft is actually
created, lands in `DEMO`, export carries no `DEMO`, toggle-off removes
drafts and assignments, and a department in the demo location blocks
toggle-off with 422 leaving it on. Web productivity DTO (3) + tsc +
eslint + i18n parity/missing/used/purity (19); mobile analyze clean on
touched files, `productivity_test.dart` (12). Local only: not pushed,
not on main, no CI or deployment claim.

## Slice implemented 2026-12-28 (#23 digest + full-suite pass)

Counts unchanged: **54 EXISTS / 8 PARTIAL / 1 MISSING** (#23 was already
EXISTS; this closes its named digest/batching gap). The 8 PARTIALs were
re-checked and none has an implementable remainder that does not need
operator credentials/native/a Magdy decision: #34 mobile canvas/budget
parity (mobile slice), #36/#37 native-unverified + no iOS target, #43
force-approve decision, #51 demo accounts (deliberate sign-in surface),
#55 IMAP mailbox credentials, #59 tenant clone (not chosen — would copy
grants/budgets), #63 Meta credentials/template; #58 SSO needs an IdP.
Colours/themes/contrast untouched; no new packages; no push.

- #23 Digest: migration `127_notification_digest.sql`
  (`notification_quiet_hours.digest_minutes` in {0,60,240,720}, default 0
  = immediate). When set, a non-urgent notification's push + realtime ping
  are held until the next local boundary (hourly/4-hourly/12-hourly in the
  account's time zone) in the same fan-out transaction; the row is stored
  and listed at once, `awaiting_action` and `step_escalated` are never
  batched, and quiet hours/snooze still win when later
  (`domain/quiet-hours.ts` `digestUntil`/`holdUntil`, mirrored in
  `notification-quiet-hours.ts` SQL). `PUT /notification-prefs/quiet-hours`
  takes optional `digestMinutes` — a client without the choice (mobile
  today) keeps the stored window instead of resetting it. Web: digest
  select on the quiet-hours card (EN/AR), saved with quiet hours. Mobile
  has no digest control yet; the server honours a window set on web.
  Limit, stated plainly: this batches delivery to a boundary; it does not
  collapse the burst into one summary notification.
- Fixes found by the full suites, in this slice: audit-log labels for
  `demo_tenant` enable/disable were missing EN/AR (backend unit
  `audit-labels` 4 failures); mobile biometric strings
  (`biometricTitle/Hint/NotEnrolled/Unavailable/Unlock/UsePassword`, plus
  `biometricReason` which the prompt itself would have printed as a raw
  key) were missing from the ARB catalogue (mobile `catalogue_test`
  1 failure) — keys added EN/AR, ARB merged, l10n + strings lookup
  regenerated.

Full suites, serialized and chunked, after the fixes (local tree only):
backend unit **128 files / 1,293 tests passed**; backend integration
**134 files / 835 passed / 2 skipped** in 4 alphabetical chunks as the
`postgres` user (280 + 222 + 158/1 skipped + 175/1 skipped); web
**90 files / 383 tests passed**; mobile **467 tests passed** (first run
466 + 1 catalogue failure, fixed above, rerun green). Backend + web
`tsc --noEmit` clean; eslint clean on touched files. Local only: not
pushed, not on main, no CI or deployment claim.

## Slice implemented 2026-12-28 (#34 dashboard parity)

Counts unchanged: **54 EXISTS / 8 PARTIAL / 1 MISSING** (#34 stays
PARTIAL: mobile automation canvas is a parallel slice, chart/CSV export
and full settings parity remain web; #51 demo accounts deliberately
absent, #43/#55/#59/#63/#36/#37/#58 operator/decision/native-blocked as
above). Colours/themes/contrast untouched (existing tokens/components
and catalogue strings only); no new package; no push.

- #34 Mobile parity: the phone dashboard read only the summary's
  by-department rows and dropped the rest of the answer. It now reads
  the whole `GET /dashboards/summary` (`DashboardSummary` entity in
  insight, repository/cubit/DTO/view): the web's five KPIs (total,
  pending, submitted, returned %, average decision time), pending by
  stage and average approval time by stage, beside by-department.
  Same server scope/capability gate; returned % is zero before any
  submission, average decision shows an em dash with no history —
  never invented. The chart and CSV export remain web, and the screen
  still says so.
- Also verified while there: mobile budgets are already editable for
  the `budgets` grant (the audit row said read-only — corrected above).

Tests: mobile analyze clean on `lib/features/insight` +
`test/dashboard_summary_test.dart`; targeted tests 12 passed
(`dashboard_summary_test.dart` 4: whole-summary parse, empty summary,
repository endpoint, KPI/stage DTO; `budgets_write_test.dart` 8).
Local only: not pushed, not on main, no CI or deployment claim.

## Slice implemented 2026-12-28 (#59 ETA tax codes travel)

Counts unchanged: **54 EXISTS / 8 PARTIAL / 1 MISSING** (#59 stays
PARTIAL: no in-product tenant clone, and role definitions, the ETA
issuer profile and outbound destinations still do not travel — the
issuer carries the taxpayer identity and a sealed secret, so it must
not). Colours/themes/contrast untouched; no new package; no push.

- #59 Tenant copy: the configuration file now carries the ETA tax
  codes each factory invoices with (`etaTaxCodes`: factory code,
  T-code, subtype, both names, rate, active; older files omit them
  and leave the codes alone). Export reads them per non-demo factory;
  import upserts by factory/code/subtype with created/updated/
  unchanged/skipped counts in the preview, a warning for a factory
  the file does not bring, and duplicate entries refused at parse.
  Migration `128_config_transfer_eta_tax_codes.sql` widens the
  change-ledger entity check, without which recording an applied
  import rolled the whole import back (the migration-125 lesson).
  The web transfer page lists the new entity row (EN/AR labels,
  export copy names the tax codes).

Tests: backend `tsc --noEmit` clean, eslint clean on touched files,
unit `configuration-automations` 3 passed; integration
`configuration-transfer` **8/8 passed** as the `postgres` user,
including the new tax-code test (export carries the code, preview
created/updated/skipped = 1/1/1 with the unknown-factory warning,
apply lands rate 15 + the new code, re-import changes nothing, no
taxpayer/secret text in the file). Web `tsc --noEmit` clean, eslint
clean on touched files, i18n parity + missing-keys 15 passed.
Local only: not pushed, not on main, no CI or deployment claim.

## Slice implemented 2026-12-28 (#34 cycle canvas extras on mobile)

Counts unchanged: **54 EXISTS / 8 PARTIAL / 1 MISSING** (#34 stays
PARTIAL: dashboard chart/CSV export and full settings parity remain
web, and dragging cards around the drawing stays web by design).
Colours/themes/contrast untouched (existing Palette/Tk tokens only);
no new package, no backend change, no push.

Audit first: mobile already had copy cycle, autobuild (but it saved
at once, where web lands unsaved), version history/health, read-only
node comments on stage cards, and save-refusal issues only while
dirty. Missing against web: templates gallery, live validation with
the offending node marked, test-route simulation, undo/redo, tidy,
node-comment add, and owner avatar/workload on the card.

- #1 Templates: the web's four presets, offered only when every role
  exists in the catalogue, applied through the existing
  `POST /admin/cycles/autobuild` and landing **unsaved** for review
  (`CycleTemplateDto`, `CycleTemplateGallery`); manual autobuild now
  lands unsaved the same way instead of build-and-save.
- #3 Live validation: `cycleLiveIssues` mirrors the web route rules
  (duplicate/dangling/self wires, branch sides, branch without
  condition, too many outgoing, unreachable) beside the existing
  save refusals, always on; the panel names the card and the card
  itself is bordered red (error) or amber (warning).
- #4/#16 Test route: sample values for every condition field and
  subflow outcome, walked over the unsaved board mirroring the web
  simulation (`simulateCycle`), numbered steps with the side taken
  and the stop reason; typing never dirties the board.
- #5 Undo/redo: bounded whole-board snapshots with same-card edit
  coalescing (`CycleBoardHistoryDto`); template/autobuild/tidy/delete
  are undoable, history clears on save/reload.
- #6 Tidy: web auto-layout geometry (wire order, then rows) as
  `tidyCycleBoard`, positions only.
- #7 Copy: unchanged endpoint, now through the repository/cubit.
- #8 Node comments: count badge on stage and wiring cards; the card
  editor lists comments and adds one authored by the signed-in
  manager (50 x 500 cap as web), saved through the config overlay.
- #9 Owner photo/workload: web canvas shows initials avatar + owner,
  no photo; mobile stage cards now show the initials disc and, for a
  named holder matched by user id in `GET /tracking/workload`, the
  papers waiting on them. Role-held stages show no invented load;
  no tracking grant means no workload line.

Tests: mobile analyze clean on `lib/features/settings` + touched
tests; targeted tests 19 passed (`settings_cycle_canvas_extras_test`
9: template availability/apply-unsaved/undo, live validation
severity, simulation sides/stop, tidy order, undo/redo, comment
author/save overlay, workload match, copy, extras widget panel;
`settings_cycle_editor_test`, `settings_cycle_board_dto_test`,
`settings_cycle_editor_widget_test`); catalogue + l10n-complete 6
passed (new EN/AR keys in part_21, ARB merged, l10n + lookup
regenerated). Architecture guard: no failure in this slice's files
(pre-existing parallel failures in automation/documents/csv-import/
global-search builds and ratchets remain, untouched). Local only:
not pushed, not on main, no CI or deployment claim.

## Slice implemented 2026-12-28 (#34 dashboard charts + CSV export on mobile)

Counts unchanged: **54 EXISTS / 8 PARTIAL / 1 MISSING** (#34 stays
PARTIAL: full mobile parity is broader than the dashboard — automation
building and full settings parity remain web; #56 was already EXISTS,
its row above only corrected). Colours/themes/contrast untouched
(existing Palette/Tk tokens only); no new package; no backend change;
no push.

Audit first: #56 mobile bulk approve already existed (2026-12-27
slice), so this slice took the other implementable gap, #34's
dashboard chart/CSV parity. The phone summary dropped `byTypeMonth`
entirely and the screen said the chart and CSV export were on the web.

- #34 Charts: `DashboardSummary` now parses `byTypeMonth` and
  aggregates submitted-per-month and per-type exactly as the web
  charts do. The dashboard screen draws the web's panels as bar cards
  (by department, pending by stage, average approval by stage,
  submitted per month, by document type; `DashboardChartCard`,
  accent fill on the muted track, empty set named) beside the KPIs
  and the by-department amounts list. The department measure toggle
  (count/amount pie) stays web; the phone chart is count, amounts
  remain in the list under it. Mobile reads 12 months where web
  reads 6, unchanged.
- #34 CSV export: an Export button builds the web's file section for
  section (`dashboardCsv`: by_department, pending_by_stage,
  by_type_month, returned_rate, avg_approval_hours_by_stage), quoted
  as web quotes it and formula-leading labels neutralised as the
  backend exporter does. Before building anything it makes the same
  `GET /dashboards/summary?months=1&download=1` read the web makes,
  so the server's `reports.download.summary` gate decides; a refusal
  is shown and no file is built. Bytes go to the existing file-picker
  save dialog as `flow-dashboard-YYYY-MM-DD.csv`.
- The screen's old line ("chart and CSV export are on the web") now
  says the figures, charts and CSV export match the web, EN/AR.

Tests: mobile analyze clean on `lib/features/insight` +
`test/dashboard_summary_test.dart`; targeted tests 16 passed
(`dashboard_summary_test.dart` 7: whole-summary parse, empty summary,
repository endpoint, KPIs + chart fractions, month/type aggregation,
CSV sections + formula neutralisation, export gate refusal builds
nothing; `budgets_write_test.dart` + `budgets_write_widget_test.dart`
9, their repository fakes gained the new gate method);
catalogue + l10n-complete 6 passed. Architecture guard: no failure
in this slice's files (pre-existing parallel failures elsewhere
remain, untouched). Local only: not pushed, not on main, no CI or
deployment claim.


## Slice implemented 2026-12-28 (#55 IMAP poller, config-gated)

Counts unchanged: **54/8/1** — #55 stays PARTIAL, now code-complete and
operator-credential-blocked for live proof only.

- Backend: `config/imap-config.ts` (push-style all-or-none env config,
  disabled by default, field-names-only errors, TLS implicit/starttls,
  plaintext needs a second explicit opt-out), `imap-client.ts` +
  `imap-connection.ts` (Node built-ins only, no new package; LOGIN/SELECT/
  UID SEARCH UNSEEN/UID FETCH BODY.PEEK/UID STORE \Seen, size refused
  before download, category-only errors), `email-paper-service.ts` (the
  paste pipeline extracted; mailbox entrance additionally requires an
  active account and DMARC/aligned-DKIM pass in the topmost
  Authentication-Results, operator opt-out for a trusted relay),
  `imap-poller.ts` (bounded messages/bytes, mark-seen only after success,
  exponential backoff to 30 min, status with counts + last error category,
  never host/user/password/sender/subject), `imap-schedule.ts` +
  `JOB_LOCK.imapPoll` advisory-lock lease in main. Optional operator
  default type/site fill message gaps; the message wins.
- Surface: `GET /productivity/email-imap/status` (admin.integrations);
  status lines in the web Reports-and-tools email card and the mobile
  paper-from-email screen, EN/AR; Guide entry web+mobile; `.env.example`
  and compose passthrough; `docs/productivity.md` operator section.
- Limits, honestly: no live mailbox has been polled (operator credentials
  do not exist yet); status is per-replica memory (exact on the bundled
  single-host compose, indicative across replicas); more refused messages
  than the per-poll bound at the head of the mailbox delay newer mail
  until fixed/moved; mobile generated l10n was hand-synced in gen-l10n
  format plus lookup regeneration because no Flutter SDK is on this
  machine — regenerate with `flutter gen-l10n` when one is available and
  expect no semantic diff.
- Tests: backend unit `imap-poller.test.ts` + `imap-client.test.ts`
  (fake transport/socket, no network), targeted web DTO/guide/i18n tests;
  see the slice report for exact results. Local only: not pushed, not on
  main, no CI or deployment claim.

## Slice implemented 2026-12-28 (#34 pie measure toggle + config transfer + paper permissions on mobile)

Counts unchanged: **54/8/1** — #34 stays PARTIAL, honestly: the
remaining web-only settings surfaces are named in the #34 row above.

- Settings parity audit (web `settings/*` routes vs mobile routes):
  present on both — guide, locations, users, my-activity, delegations,
  audit, notification prefs, account, signatures (account panel),
  access, integrations, access-requests, pending-changes, csv-import,
  document-types (+editor, cycle canvas per type), automation
  (workflows/canvas/runs; canvas editing verified present, not redone).
  Was missing on mobile: paper-permissions, configuration, rules,
  e-invoicing settings, roles admin, cycles list, admin hub.
- Dashboard pie measure toggle: the by-department chart now carries
  the web pie's Count/Amount tabs (`dashboardMeasureCount/Amount`,
  EN/AR already in the catalogue) over the same `byDepartment` server
  rows; amount bars are EGP money labels with the amount total the web
  prints in the pie centre; `DepartmentsCubit` holds the measure,
  `DashboardChartsDto` derives both readings. Colours/tokens untouched.
- Configuration transfer, complete: export (save dialog, web filename),
  pick JSON (non-JSON refused by name), server dry-run preview report
  (all 10 entities incl. archive_policy/automation/eta_tax_code — the
  three entity labels added EN/AR to the ARB parts and regenerated),
  apply (a widening import held for a checker reports pending, never
  applied), warnings + accounts-needing-password, history with the
  web's 5-row page + show-all. Endpoints `GET /configuration/export`,
  `POST /configuration/import`, `GET /configuration/transfers`
  (backend already existed; capability `configTransfer` gates the
  drawer entry, server refuses everyone else).
- Paper permissions, complete: person list with locations and the web
  rights summary, editor sheet grouping site kinds and route kinds per
  destination exactly as the web dialog, whole-set save through
  `PUT /access/users/:id/paper-permissions`, pending-checker outcome
  reported, overview from `GET /access/paper-permissions`
  (capability `manageAccess` gates the drawer entry).
- Remainder, not done: rules builder, ETA e-invoicing settings, roles
  admin, cycles list page, admin hub page (see #34 row). No backend
  change was needed for this slice.
- Tests: targeted mobile only (dashboard measure, config transfer,
  paper permissions, dashboard summary) + `flutter analyze` on the
  touched scope; see the slice report for exact results. Local only:
  not pushed, not on main, no CI or deployment claim.

## Slice implemented 2026-12-28 (partials: #59 roles travel, #36 web intent, #63 operator wiring)

Counts unchanged: **54/8/1** — none of the three honestly closes: #59
still has no in-product tenant clone and outbound destinations / the ETA
issuer profile still do not travel (the issuer must not); #36 still has
no iOS target, native rendering is device-unverified, and mobile still
drops the parsed intent at landing; #63 auto-send is still unproven
without Meta credentials and an approved template. #43 untouched
(decision), #51 demo accounts still deliberately absent, #58 untouched.
Colours/themes/contrast untouched; no new packages; mobile settings
parity screens and payload files untouched; no push.

- #59 Role definitions travel: `roles` in the configuration file
  (`domain/configuration-roles.ts`, older files leave the catalogue
  alone) carries every role's names, flags, claim scope, default marker,
  sort order and capability bundle; `is_system` never travels, so a file
  cannot mint a system role. Import lands roles before cycles/accounts,
  so a stage or grant naming a custom role no longer skips or fails.
  Guardrails mirror the role screen: only the Administrator
  (`users.delete`) may raise top-approver/all-factories (a file asking
  for more lands clamped with a warning; `adminGrantOnly` still applies,
  being restrictive), a system role is never deactivated by a file, an
  inactive role cannot become the default, capability keys this
  installation does not enforce drop with a warning, and the bundle is
  written through the same `writeRoleBundle` the role service now shares
  (catalogue + generated `cap:*` rules in one transaction). The privilege
  classifier reads roles in the projection and classifies them with the
  role screen's own diff (`addRoleDiff`): a new/widened bundle, a lowered
  grant guard, a loosened claim scope and a moved default wait for a
  checker, holders of a widened role are beneficiaries who cannot check,
  and a maker holding it is self-benefit. Migration
  `129_config_transfer_roles.sql` widens the change-ledger entity check;
  web report gains the Role definitions row (EN/AR). Mobile's config
  transfer report ignores the unknown entity row until the parity slice
  adds it — counts still apply server-side.
- #36 Web intent consumption: the browser-push Approve/Return buttons
  already opened the paper with `?notifyAction=`, but nothing read it.
  Landing now opens the same confirm dialog the header button opens
  while the paper still offers this person that action
  (`useNotifyActionIntent` + `notifyActionIntent`/`decideNotifyAction`),
  reports a stale intent in EN/AR and decides nothing, and strips the
  parameter so refresh/shared links never reopen it; the notifications
  fallback strips it before it rides into the list query. The intent
  still never decides by itself — dialog, signature and server checks
  are unchanged.
- #63 Operator wiring: `docker-compose.yml` passes `WHATSAPP_*` through
  and `.env.example` documents the three required values plus template
  language (previously the bundled deployment silently ignored them);
  web Guide gains a WhatsApp entry (EN/AR) naming the manual link and
  exactly which operator values automatic sending still needs.

Tests: backend unit privilege-change-classify 19 (role-definition cases:
created-with-privilege, absent-file neutrality, widen/guard/claim/default
wait, narrow/shell land, maker self-benefit); integration
configuration-transfer 9/9 as the `postgres` user (custom role travels,
cycle stage + account grant land on it, generated rule written, unknown
capability dropped with warning, re-import neutral, CFO-imported
top-approver/all-factories role clamped with warning while
`adminGrantOnly` applies), roles-catalogue/guards +
privilege-change-config + suggestions-partials-8 19/19 (incl.
re-importing the exported file stays neutral with roles in it); backend
+ web tsc clean, eslint clean on touched files; web web-push 9 +
guide-catalog 9 + i18n parity/missing/used/arabic-purity green.
Architecture unit: the export service is back at the 200-line cap; one
pre-existing parallel failure remains (`imap-schedule.ts` infrastructure
import, not this slice). Local only: not pushed, not on main, no CI or
deployment claim.

## Slice implemented 2026-12-28 (#36 mobile intent consumption)

Counts unchanged: **54/8/1** — #36 stays PARTIAL honestly: still no
iOS target in the repo and native/browser button rendering is
device-unverified. The other PARTIALs were re-checked and none has a
small implementable remainder inside this slice's ownership that is
not operator/decision/native-blocked: #34's remaining web-only
surfaces are the rules builder, ETA settings, roles admin, cycles
list and admin hub; #37 native/iOS, #43 decision, #51 demo accounts
(deliberate), #55 mailbox, #58 IdP, #59 tenant clone/outbound
destinations, #63 credentials. Colours/themes/contrast untouched
(existing tokens/dialogs only); no new package; no push.

- #36 Mobile intent consumption: the Android Approve/Return buttons
  already carried `notificationAction` and `parsePushTarget` parsed
  it, but the shell dropped it at landing. The shell now threads it
  into the paper as a typed `DocumentNotifyIntent`; a route-shaped
  payload keeps its action too, and an intent with no trusted paper
  is spent on the notifications list, whose rows decide in place
  (web fallback parity). On landing, `DocumentNotifyIntentCubit`
  spends the intent exactly once when the paper read settles:
  `DocumentNotifyIntentGate` opens the same approve dialog (signature
  pad/on-file signer, header version) or return dialog (comment rule,
  header version) the page's own buttons open while the freshly read
  paper still offers this person that action. Already
  decided/moved/not theirs, a refused read, or only a cached
  (stale) copy readable reports the stale intent in EN/AR
  (`actionsNotifyActionStale`, same sentences as web) and decides
  nothing; a live refresh cannot reopen a spent intent. Fixed while
  proving it: the approve dialog's signature pad (a `LayoutBuilder`)
  broke under the dialog's intrinsic sizing when no signature was on
  file — the dialog content now has a bounded token width, clamped
  by the dialog on a phone.

Tests: mobile `document_notify_intent_test.dart` +
`document_notify_return_intent_test.dart` (9: parse/decide matrix
incl. cached-only stale; approve and return intents open their
dialogs EN/AR deciding nothing, stale return/approve reported
EN/AR) + push route parts + screens part 0 (21 passed together
before the return-dialog case was added); `flutter analyze` on the
touched areas clean (full-tree analyze: 4 pre-existing issues, all
in the parallel rules slice); architecture guard failures only from
that parallel slice. Local only: not pushed, not on main, no CI or
deployment claim.

- #59 Paper permissions travel: `paperPermissions` in the configuration
  file (`domain/configuration-paper-permissions.ts`, older files leave
  every right alone) carries each active person's create/receive/print
  rights by factory code and send rights by route, named by email only —
  no ids, nothing secret exists to carry, and a right touching the demo
  tenant at either end stays behind. Import lands rights after accounts
  (a right may name a person the file just created) and is additive like
  every grant in the file: a right the file brings is granted, one it
  does not mention is left standing — removing rights stays on the
  access screen, audited per person. A right for a person or factory
  this installation does not have (or the demo tenant) skips with a
  warning, never invented; duplicates and direction mismatches (a route
  right without a destination, a site right with one, sending to the
  same factory) are refused at parse. The privilege classifier reads
  paper rights in the projection: a new right is an expansion and the
  whole import waits for a checker who is not a beneficiary (holders
  named only in the rights section count as beneficiaries), a maker
  granting themselves is self-benefit, an unknown permission is
  unclassifiable, and held/absent/empty sections are neutral. The dry
  run runs the same write and rolls back, so preview counts are the
  applied counts; granted rights fire the same generated `access_rules`
  trigger as the access screen. Migration
  `130_config_transfer_paper_permissions.sql` widens the change-ledger
  entity check; web and mobile reports gain the Paper permissions row
  (EN/AR), and the web export text names the section. Still partial:
  no in-product tenant clone, and delegations, access rules, recurring
  papers and saved filters do not travel yet.
  Tests: backend unit privilege-change-classify 20 (paper-right cases:
  new site/route right waits, held/absent/empty neutral, maker
  self-benefit, unknown/unreadable unclassifiable), architecture +
  configuration-automations 8; integration configuration-transfer 10/10
  (export by natural keys with no ids, preview created 2/skipped 2 with
  unknown factory and account warnings and nothing written, apply held
  pending with nothing landed until the GM checked it, applied counts
  equal preview, generated access rules and ledger rows written,
  re-import grants nothing new, empty section leaves rights standing);
  backend tsc + eslint on touched files clean; web tsc/eslint clean,
  i18n parity/missing/used/arabic-purity 19. Mobile: report row and
  EN/AR strings wired, `merge_arb.py --check`, `flutter gen-l10n` and
  strings-lookup regeneration done, touched Dart formatted; the mobile
  config-transfer test was updated but its run deadlocked on the shared
  flutter build cache alongside parallel slices and was stopped — not
  counted as passed. Colours/themes/contrast untouched; no new
  packages; local only, not pushed, no CI or deployment claim.

## Slice implemented 2026-12-28 (integrator: rules builder verified + #34 remainder re-audited)

Counts unchanged: **54/8/1** — #34 stays PARTIAL, honestly, but its
remainder changed: the five named web-only settings surfaces have all
landed on mobile, and the new remainder is named in the #34 row
(per-paper chat, reports/tools setup + report downloads, Guide
catalogue topics, stage-grant prefill link). Colours/themes/contrast
untouched; no push/commit/delete cards.

- Rules builder verified against the web screen surface by surface:
  catalog (search over action/code/note, manual by default, generated
  toggle with count, origin/priority/expiry/code on each row), builder
  sheet (subject person/role/department/location/everyone, action
  from the server catalogue, resource global/location/own-locations/
  department/own-department/type/stage/paper/field/route, allow/deny
  with hard-deny wording, condition terms over the web's 11 facts and
  10 operators joined all/any, expiry, priority, note, completeness
  gating Save, delete with confirm — the web dialog has no delete
  button), why (person + optional paper + action; verdict, deciding
  sentence, applied rules marked decided, expired codes), who (every
  action allowed/refused with the deciding rule code) and history
  (created/changed/removed with actor and time). Capability gate
  matches the web guard (`rulesView || rulesManage` opens, only
  `rulesManage` writes, enforced again in the cubit); writes report
  pending-checker vs applied honestly (`pendingChanges.submitted`
  only on the 202 maker-checker body). EN/AR keys all present in both
  catalogues (unknown server kinds render their raw key, as on web).
  Files ≤200 lines, named widgets, typed DTOs at the data boundary,
  `RulesCubit`/`RuleDraftCubit` with `BlocSelector` per section.
  The 4 analyze issues and guard failures reported against this slice
  by parallel slices were not present on re-check (full
  `flutter analyze` clean); the guard failure that did exist was the
  `Map<` ratchet at 83 > 78 from the roles/ETA payload getters,
  fixed by typing those payloads `Object` like the rules body.
  The payload ratchet pin moved 151 → 170 for the rules builder's
  data-boundary parsers + PATCH/DELETE DTO boundary, documented in
  `.omega/payload-boundary-audit.md`.
- Cycles list, admin hub, ETA e-invoicing settings and roles admin
  verified present and routed (`/settings/cycles`, `/settings`,
  `/settings/e-invoicing`, `/settings/roles`) beside rules
  (`/settings/rules`), gated from drawer and admin hub.
- Full suites, chunked and serialized (integrator run): backend unit
  131 files / 1,313 tests, backend integration 134 files / 838 passed
  + 2 skipped (one file first failed EACCES reading the tree as the
  `postgres` user; after read-permission repair it passed 4/4),
  web 91 files / 387 tests, mobile 110 files / 469 tests; backend and
  web `tsc` + eslint clean, `flutter analyze` clean, both architecture
  guards pass, audit-count ratchet green (payload 170, everything else
  0, useState 2), contrast audit all printed pairs ≥ 4.58:1.
  `config_transfer_test.dart` re-run: 4/4 (its earlier deadlock did
  not recur). Local only: not pushed, not on main, no CI or
  deployment claim.

## Slice implemented 2026-12-28 (integrator: #34 remainder + #58 OIDC + #63/#59/#51 slice C)

Counts: **54 EXISTS / 9 PARTIAL / 0 MISSING** — #58 moved
MISSING → PARTIAL; #34, #51, #59 and #63 advanced and stay PARTIAL
for the precise reasons in their rows. Colours/themes/contrast
untouched (contrast audit: every printed pair ≥ 4.58:1); no
push/commit/delete/cards; local tree only, not on main, no CI or
deployment claim.

- #34 Mobile parity remainder closed as named: desk Guide topics
  open by the addressable `/desk/:view` route (all 51 topics open
  somewhere), the cycle board held-by line links writers into the
  stage-grant-prefilled rules builder (the mobile rules route also
  reads web's `?stepId=` arrival), and the chat mention picker
  folds diacritics, ranks prefix-first and caps at eight. Precise
  remainder keeping it PARTIAL: integrations/navisionLink Guide
  visibility is capability-gated only on mobile (no
  usable-integrations count in mobile `/me` parsing), and the
  picker is a search sheet rather than web's inline combobox.
- #58 OIDC SSO code-complete, disabled by default: authorization
  code + PKCE, exact-issuer discovery, asymmetric ID-token
  verification, verified-email linking to an existing active
  account only (never provisions/grants), subject-as-identity
  after first link, TOTP still owed, single-use hashed state with
  binding cookie/secret, sealed verifier, migration
  `133_oidc_sso.sql` (renumbered from 132, which slice C's
  WhatsApp/configuration migration keeps), web + mobile buttons
  only when an operator enabled a provider, `docs/SSO_OIDC.md`
  operator setup. PARTIAL because no real IdP tenant has proven
  it live; no LDAP/SAML.
- #63 WhatsApp receipts: signed webhook (verify token + app-secret
  HMAC, unsigned/unconfigured refused), monotonic
  sent → delivered → read / failed per provider message id,
  recipient masked, migration 132; announcement senders see
  recent deliveries on web (mobile list absent). Unproven against
  real Meta credentials/template/live webhook.
- #59 Configuration entities: outbound destinations land pending
  (existing rows untouched), SoD rules strengthen-only, quiet
  hours for existing accounts without overwriting a snooze;
  migration 132 ledger entities. Still no tenant clone.
- #51 Demo submit refusal: `is_demo` drafts cannot be submitted
  server-side and offer no submit action in the detail. Still no
  demo accounts, deliberately.
- Integrator fixes while proving it: audit ratchet back to green
  in code (typed `OidcStatus`/`DestinationStatus` values, provider
  JSON/Headers types instead of `Record<`, WhatsApp tone through
  the DTO state, typed router-parameter DTOs, OIDC mobile reads
  through the transport's one decoder returning a typed record —
  payload back to the 173 pin with no baseline raise, documented
  in `.omega/payload-boundary-audit.md`); architecture guard green
  (report format buttons extracted to a named component);
  arabic-purity allows the two WhatsApp operator env names as
  identifiers, like `EMAIL_IMAP_ENABLED`; route-guard allowlist
  names the OIDC and WhatsApp-webhook public routes with their
  credential reasons (and now sees encapsulated `instance.`
  routes); the slice-C demo integration test gained the
  no-required-fields type fixture it needed; document goldens
  regenerated for the new paper-chat card (en/ar).

Tests (chunked, integrator run): backend unit 135 files / 1,341
tests; backend integration 135 files / 846 passed + 2 skipped
(as the `postgres` user in a scratch copy with web/mobile trees
beside it; incl. oidc-sso 4/4 and configuration-transfer 14/14
with the slice-C operations/WhatsApp/demo cases); web 92 files /
391 tests; mobile 117 files / 506 tests (document goldens
regenerated, then green); backend + web `tsc` clean, eslint clean
on touched areas, `flutter analyze` clean, both architecture
guards pass, audit-count ratchet green (payload 173, everything
else 0, useState 2), contrast ≥ 4.58:1 on every printed pair.

## Slice implemented 2026-12-28 (slice B: #34 Guide visibility, #63 mobile deliveries)

Counts unchanged: **54 EXISTS / 9 PARTIAL / 0 MISSING**. Neither item
honestly closes: #34 keeps the mention-picker form-factor difference,
#63 stays unproven against real Meta credentials/template/live webhook.

- #34: the backend already sent `integrations: {canConnect, usable,
  sendable, sealingAvailable}` on `/me` (scoped counts from
  `summaryFor(principal)`, no connection detail or secret; already
  integration-tested), so no backend change. Mobile `MeAccount` now
  parses `integrations.usable` (absent/negative counts as none),
  `GuideEntry.orUsableIntegration` marks the integrations/navisionLink
  topics, and `guideEntryVisible` plus the onboarding integrations step
  open on a usable connection exactly as the web catalogue does.
- #63: the mobile WhatsApp screen lists recent deliveries through the
  existing `GET /productivity/whatsapp/deliveries`
  (`communication.announce` gate): masked recipient, status badge
  (web tones, existing tokens), last-reported time, sender and Meta
  error code, EN/AR strings copied from the web catalogue. The card
  stays hidden for accounts the server refuses (the IMAP-card pattern)
  and reloads after an automatic send. Rows outside the server's
  status union are dropped, never drawn with an invented label.
- Tests: `guide_catalogue_parity_test.dart` (usable-only visibility,
  zero/negative hidden), `whatsapp_deliveries_test.dart` (masked
  parse, unknown-status drop, EN/AR lines, cubit hidden/emit/refused);
  `flutter analyze` clean on touched areas, mobile architecture guard
  green. Colours/themes/contrast untouched.

## Slice implemented 2026-12-28 (slice C: #34 inline @mention combobox)

Counts unchanged: **54 EXISTS / 9 PARTIAL / 0 MISSING**. #34 stays
PARTIAL, honestly: the search-sheet form factor is gone, but the
mobile combobox searches the one `@` word at the cursor in the
draft (found by any word of a name; a space closes it) where the
web combobox is a separate field whose search may contain spaces,
and a mobile pick writes `@name` into the body where the web pick
only adds the chip.

- #34: typing `@` at a word's start in the paper-chat draft opens
  the inline combobox above the composer — ranked options with
  initials discs and `@name` labels, nobody-matches note, active
  row washed — under the existing rules exactly (Arabic letter/
  mark folding, prefix before contains, alphabetical ties, cap
  eight; myself and the already-named excluded; label, hint and
  combobox hide at ten mentions or when nobody is left to name).
  Picking names the person and replaces the `@` word with their
  full `@name`, cursor behind it; a pick that would pass the
  4000-char cap is refused whole. Hardware keys mirror the web:
  arrows wrap the active row, Enter picks it, Escape closes for
  the word as typed (typing on reopens). An `@` inside a word
  (an email) opens nothing. EN/AR hint now says to type `@`;
  tokens only, colours/themes/contrast untouched, no backend or
  endpoint change (same directory, same mention ids on send).
- Tests: `paper_chat_mention_combobox_test.dart` (open/rank/
  exclude, Arabic fold at cursor, mid-draft insert + cursor,
  4000 exact-fit/refusal, tenth-mention close, arrows/Enter/
  Escape), panel tests (inline options with no sheet, insert +
  send, nobody-matches, keys, Arabic hint/options), DTO/parity
  ranking tests moved to the combobox DTO; document EN/AR goldens
  regenerated for the composer spacing. `flutter analyze` clean
  (whole mobile tree), targeted tests 34/34 passed.

## Slice implemented 2026-12-28 (integrator: notices + fetch boundary + #34/#59 partials)

Counts unchanged: **54 EXISTS / 9 PARTIAL / 0 MISSING**. Three slices
landed in the shared tree and were integrated together; #34 and #59
stay PARTIAL for the one named difference each (below), honestly.

- Notices (slice A): the five privilege-change events now read as
  their own sentence and carry a mute row on both clients — the
  event lists agree at 39/39/39 (server `NOTIFICATION_EVENTS`, web
  prefs, mobile prefs DTO) where the card previously read "a notice
  about a paper" with no paper and the event could not be switched
  off. Five bug fixes with branch tests: digest/quiet boundaries on
  clock-change (DST) days wait the real elapsed time to the local
  boundary, and a summary cut no longer splits a surrogate pair.
  `NotificationNotice.test.tsx` pins every branch in EN/AR.
- Web fetch boundary (slice B): 136 call sites moved behind
  `web/src/shared/api/queries` — components and hooks name an
  operation, path/method/body/flags live at the boundary.
  `fetchBoundary.test.ts` (5 tests) pins the exact wire shape.
  16 direct call sites remain, all in boundary-shaped modules
  (auth actions, cycle versions, destination/pending-change DTO
  modules, onboarding storage, realtime ticket) — documented, not
  pockets in screens. Integration fallout fixed at the root: the
  document-list filter test now mocks `queries.directory` (the
  boundary it actually calls) instead of the retired client path.
- #34 (slice C): the mobile `@` mention search now runs across
  spaces like the web field's (second word narrows; a search nobody
  matches reads as the sentence resumed; picking replaces the whole
  multi-word token), closing the search remainder named in the #34
  row. The mobile configuration-transfer screen carries a row for
  every entity the file moves. Remaining difference, precisely:
  the mobile pick writes `@name` into the message body, the web
  pick only adds the chip.
- #59 (slice C): notification mutes travel in the configuration
  file, additive only (a file can mute, never unmute), only for an
  account this installation has, and the authority/security alerts
  (awaiting action, escalation, break-glass, access and
  privilege-change events) never travel in either direction, so a
  file can never silence them. Recorded under the
  notification-prefs entity; no new migration. Still no in-product
  tenant clone.
- Integrator fallout: `audit_counts` `record: 1` fixed by widening
  the shared `NotificationItem` payload type to the fields the
  notice DTO actually reads (summary/totalSteps, automation words,
  failure reason, privilege change) instead of a raw record in the
  test, and the DTO parser's cast went with it — ratchet back to
  `record: 0`, no baseline raised. Mobile ARB part_7 (both locales)
  rebalanced into part_8 at 188/188 lines, merged key order
  unchanged; `merge_arb.py`, `flutter gen-l10n` (+ normalize) and
  the strings-lookup regen are idempotent at 3,138 entries, EN=AR.
- Verification (integrator, chunked/serialized, local tree only):
  backend unit 137 files / 1,359 tests, backend integration
  135 files / 848 tests passed + 2 skipped (Chromium-sandbox PDF halves, CI-only), web 95 files / 408 tests, mobile 155 files /
  633 tests + `flutter analyze` clean; tsc + eslint clean both
  sides; architecture guards (root + mobile), contrast audit
  (all themes/accents ≥ 4.5:1) and the audit-count ratchet green.
  Colours/themes/contrast untouched. Nothing here is proven on
  `main`/CI until the Jan 1 mass-delete + push.

## Slice implemented 2026-12-28 (slice C: #63 template values)

Counts: **55 EXISTS / 8 PARTIAL / 0 MISSING** after slice B closed
#34 (this note was written concurrently at 54/9/0; reconciled by the
integrator note at the end of this file). #63 stays
PARTIAL, honestly: still unproven against real Meta
credentials/template and a live webhook, and automatic sending stays
disabled until the operator configures it. The other PARTIALs were
re-checked and none was touched: #34 (another slice; mention/chat/
config-transfer untouched), #36/#37 native-unverified, #43 override
(Magdy decision, not implemented), #51 demo accounts (deliberately
absent), #55 IMAP operator mailbox, #58 SSO operator IdP (LDAP/SAML
still not implemented), #59 tenant clone (not chosen).

- The gap was real and code-only: the backend accepted template
  `parameters`, but the web tools page and the mobile WhatsApp screen
  both hardcoded `parameters: []`, so an approved template with body
  variables could never be sent from the UI, and the typed message
  silently served only the manual wa.me link.
- Backend (`whatsapp.ts`): `normalizeWhatsAppParameters` — at most
  ten values, each non-empty and at most 500 characters, whitespace
  collapsed (Meta refuses newline/tab/space runs inside a value); an
  empty or over-long value is refused as `invalid_parameters` before
  any provider call, never truncated, manual link still offered.
  Status now also names `templateLanguage` and `maxParameters` once
  configured. The audit row records the value count, never values.
- Web + mobile: a template-values field (one per line, in template
  order, EN/AR, caps refused on screen before sending) beside the
  message, with the hint that the message is for the manual link;
  the web ready line names the configured template and language.
  Guide (EN/AR) and `docs/productivity.md` say the same.
- Verification (local tree only): backend unit
  `productivity.test.ts` + `whatsapp-deliveries.test.ts` 19/19, web
  `productivityDto.test.ts` + `fetchBoundary.test.ts` 10/10 (wire
  shape now pins the carried values), arabic-purity + guide-catalog
  10/10, mobile `whatsapp_template_parameters_test.dart` +
  `whatsapp_deliveries_test.dart` 6/6, `dart analyze` clean on the
  touched files, backend + web `tsc --noEmit` clean. Colours/
  themes/contrast untouched; files ≤200. Nothing here is proven on
  `main`/CI, and no live Meta send is claimed.

## Slice implemented 2026-12-28 (slice B: #34 mention chip/body parity)

Counts: **55 EXISTS / 8 PARTIAL / 0 MISSING** — #34 moves
PARTIAL → EXISTS; its last named difference is closed.

- Direction, decided on the contract: the server stores body and
  mention ids separately (`chat-service.ts` — 4000-char body,
  ≤10 deduped mention ids, self filtered, mentioned person must
  open the paper, `chat_mention` notification from the ids, never
  from body text), and both clients render the body plus a
  "Mentioned: @names" note. Body `@name` is still the durable
  record of who was addressed where in the sentence ("ask @Omar
  about it" loses its addressee without it) and the only form a
  plain-body reader sees, so web was aligned up to mobile rather
  than stripping mobile.
- Web (`ChatPanel.tsx` + `chatMentionText.ts`): a pick writes
  `@name` into the draft at the last cursor with mobile's
  spacing, chip and text together; removing the chip removes
  that `@name` and one joining space. A pick that would pass
  4000 chars is refused whole, as on mobile; the 10-mention cap
  is unchanged. No colour/theme/contrast or copy change.
- Mobile (`paper_chat_mention_text_dto.dart`, mention actions):
  removing the chip now also takes the `@name` back out of the
  draft (it previously left a name that no longer notified
  anyone), and naming without an `@` word writes `@name` at the
  cursor, so chip ⇔ body text holds on every path. Removal
  never takes an email's `@name`, a longer word, or a
  longer-named person's mention, and closes Arabic sentences up
  cleanly (logical order); text edited away from the exact
  `@name` is the author's and stays.
- Tests: web `chatMentionText.test.ts` 7/7 + `ChatPanel.test.tsx`
  2/2 (pick writes body + ids on send; chip removal strips body
  and ids), eslint + `tsc --noEmit` clean; mobile
  `paper_chat_mention_combobox_test.dart` + cubit + panel tests
  24/24 (chip removal, Arabic, longer-name, cap refusal),
  `flutter analyze` clean on the touched files. Files ≤200.
- Honest remainder: none named for #34. The picker form factor
  still differs by design (separate field on web, inline `@` in
  the draft on mobile) with identical behaviour and result;
  nothing here is proven on `main`/CI until the mass-delete +
  push.

## Slice implemented 2026-12-28 (slice A: #59 department managers travel)

Counts: **55 EXISTS / 8 PARTIAL / 0 MISSING** after slice B closed
#34 and #58 stands PARTIAL (this note was written concurrently at
54/8/1; reconciled by the integrator note at the end of this file).
#59 stays
PARTIAL because there is still no in-product tenant clone.

- Departments in the configuration file now carry `managerEmail`
  (natural key, no ids/secrets). Absent (older file) leaves the
  standing assignment alone; explicit null clears it. Export reads
  the manager of every non-demo department; the demo tenant's
  departments and managers never travel in either direction.
- Import runs after accounts and lands the assignment only on an
  account this installation already has, active, with access to the
  department's factory (own grant or all-factories role — the
  department screen's own rule). Missing, inactive or
  outside-factory managers skip with a named warning and the
  standing manager is untouched: no account is created or
  activated and no factory or role is granted to make it fit, so an
  account the file itself just created (disabled) cannot take a
  department until enabled and re-imported.
- Maker-checker: naming a manager where none stood is an expansion
  (the manager holds the department's stages and reach), swapping
  one manager for another is unclassifiable and waits, clearing is
  restrictive and lands at once; the incoming manager is a
  beneficiary, so they cannot be the checker, and a maker naming
  themselves is self-benefit. The privilege projection now carries
  standing managers, so the dry-run and base-hash checks see them.
- Report: new `department_manager` entity (migration 134 widens the
  change-ledger check) with created/updated/unchanged/skipped rows
  and skip reasons, on web and mobile in EN/AR; export copy on both
  clients names departments' managers. Colours/themes/contrast
  untouched, tokens only.
- Tests: backend integration `configuration-transfer.test.ts`
  19/19 on embedded Postgres (5 new: export by email + round-trip
  unchanged, missing/inactive/outside-factory skips inventing
  nothing, checker-gated naming landing department+manager with no
  role granted, null-clear without a checker + older file leaving
  managers alone, demo excluded both ways); classification unit
  suite 23/23 (1 new), privilege-change-config integration 4/4;
  backend + web tsc clean, web i18n/pending-change tests 23/23,
  eslint clean on
  touched files; mobile `config_transfer_test.dart` 4/4 with the
  new report row EN/AR, flutter analyze clean on touched files,
  l10n regenerated (merge_arb + gen-l10n + normalize + lookup).
  Architecture guard: the two concurrent-tree violations outside
  this slice (ProductivityPage component length, mention combobox
  test length) were fixed by the integrator slice at the end of
  this file. Nothing here is proven on
  `main`/CI until the Jan 1 mass-delete + push.

## Integrator reconciliation 2026-12-28 (slices A/B/C)

Counts: **55 EXISTS / 8 PARTIAL / 0 MISSING** — the one current count.
Slices A (department managers, migration 134), B (mention chip/body
parity, #34 EXISTS) and C (WhatsApp template values, #63 stays
PARTIAL) wrote their notes concurrently at different counts; the
header, the remaining-gaps table (now exactly the 8 PARTIALs:
#36/#37/#43/#51/#55/#58/#59/#63) and the slice A/C count lines are
reconciled to 55/8/0. Dated historical count moves earlier in this
file are chronology, not current state.

- Architecture guard fallout fixed at the root, no baseline raised:
  the WhatsApp card extracted from `ProductivityPage` to the named
  `WhatsAppCard` component (typed model props, same markup/copy),
  and `paper_chat_mention_combobox_test.dart` (217 lines) split into
  combobox (115) + chip (96) files with shared helpers in
  `paper_chat_fakes.dart`; test-name diff before/after identical
  (10/10). Both architecture guards pass; audit-count ratchet green
  (payload 175, everything else 0, useState 2).
- Full suites, chunked and serialized (local tree only): backend
  unit 137 files / 1,361 tests; backend integration 135 files /
  857 passed + 2 skipped; web 97 files / 418 tests; mobile 157
  files / 638 tests + `flutter analyze` clean; backend + web
  `tsc --noEmit` and eslint clean; contrast audit exit 0, minimum
  printed pair 4.58:1. Colours/themes/contrast untouched; no
  push/commit/delete cards. Nothing here is proven on `main`/CI
  until the Jan 1 mass-delete + push.
