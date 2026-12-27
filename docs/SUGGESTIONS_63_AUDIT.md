# 63-suggestions audit

Audited 2026-12-27 against `main` at `4adb38b`, read-only grep evidence
(`web/src`, `backend/src`, `backend/migrations`, `mobile/lib`, plus `docs/`).
No code was changed for this audit.

**Counts: 29 EXISTS / 21 PARTIAL / 13 MISSING** (of 63).

Status meaning: EXISTS = working surface found in code (UI + backend where
applicable); PARTIAL = a related mechanism exists but the suggestion as named
is incomplete; MISSING = no evidence found. Items are numbered in the order
of the suggestion list (canvas 1–11, automation 12–18, paper 19–25, speed
26–29, motion 30–33, mobile 34–37, collaboration 38–40, security 41–45,
reports 46–48, onboarding 49–51, extras 52–63).

## Priority items

| # | Item | Status | Evidence / gap |
|---|------|--------|----------------|
| 3 | Live validation (canvas) | PARTIAL | Server validates on save/publish: `backend/src/application/canvas-service_parts/part_1.ts`, `part_3.ts` (no holder, duplicate ids, bad edges, branch problems), `backend/src/application/subflow-canvas-validation.ts`, automation publish validation in `docs/AUTOMATION.md`. No live in-canvas issue panel: no orphan/unreachable/warning surface in `web/src/features/settings/CanvasBoard_parts/` — errors surface only after save. |
| 4 | Preview (canvas) | EXISTS | "Test route" panel walks the unsaved board with sample values: `web/src/features/settings/CanvasBoard_parts/part_25.tsx`, `web/src/features/settings/canvasSimulation.ts`. |
| 10 | Draft / publish (cycle) | EXISTS | `backend/migrations/111_cycle_versions.sql` (draft/published, one draft per cycle), `PUT /admin/cycles/:id/draft`, `POST /admin/cycles/:id/publish` in `backend/src/interfaces/http/routes/canvas-routes.ts`, UI `web/src/features/settings/CycleVersionsPanel.tsx`, `web/src/shared/cycle-versions.ts`. Automation workflows also have draft/live/paused (`docs/AUTOMATION.md`). |
| 12 | Automation conditions | EXISTS | Cycle true/false condition stages (`backend/src/domain/cycle-condition.ts`, validated on save, runtime follows edges — `docs/FEATURES.md` #57) and automation condition trees (`backend/src/domain/automation-condition.ts`, `docs/AUTOMATION.md`). |
| 13 | Escalation | EXISTS | SLA sweep reminds then escalates past thresholds: `backend/src/application/sla-service.ts`, wired in `backend/src/main.ts` (`SLA_ESCALATE_HOURS`, default 48); `step_escalated` notification/push (`backend/src/domain/notification-events.ts`, `backend/src/domain/push.ts`); vacant-role escalation `backend/src/application/stage-holders.ts`, `backend/migrations/106_vacant_role_escalations.sql`. Note: thresholds are global config, not per-stage/per-cycle. |
| 19 | Paper progress | EXISTS | Stage n-of-total and percent: `web/src/features/documents/CycleMap.tsx` (`flow.stageOf`), `web/src/features/documents/FlowView_parts/part_2.tsx` (stages approved x/y, percent), live state in `web/src/features/documents/cycleGraphState_parts/`. |
| 20 | Blocker | PARTIAL | Stuck-paper list with waiting hours and holder workload: `backend/src/application/tracking-service_parts/part_1.ts` (`stuck`, `workload`), `web/src/features/tracking/TrackingPage.tsx`, mobile tracking screen. No explicit per-paper "blocked by / blocker reason" field or badge on the paper itself. |
| 23 | Smart notify | PARTIAL | Per-event mute preferences (`web/src/features/settings/NotificationPrefsPage.tsx`, `backend/src/interfaces/http/routes/notification-routes.ts`), reminder + escalation events, push. No digest, quiet hours, snooze, or timing/batching intelligence found. |

## All 63 items

| # | Item | Status | Evidence / gap |
|---|------|--------|----------------|
| 1 | Canvas templates | PARTIAL | PDF form templates exist (`web/src/features/settings/PdfTemplatePanel.tsx`) and demo cycles/types are seeded (`backend/src/infrastructure/db/demo-configuration.ts`), but no cycle/canvas template gallery or "start from template" in the canvas (`CanvasBoard_parts/`, `TypeCanvasPage.tsx`: no template/preset hits). |
| 2 | Autobuild (generate cycle) | MISSING | No auto-build/generate/preset/wizard hits in canvas UI or `backend/src/application/canvas-service_parts/`. |
| 3 | Live validation | PARTIAL | See priority table. |
| 4 | Preview | EXISTS | See priority table. |
| 5 | Undo / redo | MISSING | No undo/redo in canvas UI; only a prose mention in `backend/src/application/subflow-canvas-validation.ts`. |
| 6 | Tidy (auto-layout) | EXISTS | Tidy button: `web/src/features/settings/CanvasBoard_parts/part_24.tsx`, wired in `part_32.tsx`. |
| 7 | Copy cycle | MISSING | No duplicate/clone/copy for a cycle or document type in `DocTypesPage.tsx`, `CyclesPage_parts/`, or `canvas-routes.ts`. (Duplicate-as-new exists for a paper, `docs/FEATURES.md` #42; configuration transfer moves config between installations.) |
| 8 | Node comments | MISSING | Nodes show a derived system note (`nodeNote` in `CanvasBoard_parts/part_27.tsx`); no user comments/annotations on nodes. The only canvas "comment" is the automation decide-action comment text (`WorkflowCanvasPage_parts/part_9.tsx`). |
| 9 | Owner workload | EXISTS | `GET /tracking/workload` (`backend/src/interfaces/http/routes/tracking-routes.ts`, `tracking-service_parts/part_1.ts`), web `TrackingPage.tsx`, mobile tracking cubit/screen. |
| 10 | Draft / publish | EXISTS | See priority table. |
| 11 | Version history | EXISTS | `cycle_versions` table + history/rollback endpoints (`canvas-routes.ts`), `CycleVersionsPanel.tsx`, mobile `cycle_versions_panel.dart`; automation versions likewise (`docs/AUTOMATION.md`). |
| 12 | Conditions | EXISTS | See priority table. |
| 13 | Escalation | EXISTS | See priority table. |
| 14 | Deputy | EXISTS | Delegations with time window, optional type scope, on-behalf marking, audit: `backend/src/application/delegation-service.ts`, `web/src/features/settings/DelegationsPage.tsx` (`docs/FEATURES.md` #34). |
| 15 | Parallel approval / quorum | MISSING | No parallel/quorum/join-fork in domain, canvas service, or canvas UI; routing is a single walk (`backend/src/domain/canvas-routing.ts`). |
| 16 | Simulation | EXISTS | Same test-route mechanism as #4: `canvasSimulation.ts` + `CanvasBoard_parts/part_25.tsx`, with tests (`canvasSimulation.test.ts`). |
| 17 | Post-approval actions | EXISTS | Via automation: `stage_approved` / `paper_status` triggers with actions (create paper, set field, assign, decide, webhook, notify, start workflow) — `docs/AUTOMATION.md`, `backend/src/application/automation-action-handlers_parts/`. Not a per-stage built-in action list in the cycle editor. |
| 18 | Resubmission | EXISTS | Return with mandatory comment and resubmit path, return deadlines, `resubmit_due_soon` / `resubmit_overdue` notifications: `backend/src/application/document-lifecycle-service_parts/part_4.ts`, `backend/src/application/deadline-service.ts`, `NotificationPrefsPage.tsx` event list. |
| 19 | Paper progress | EXISTS | See priority table. |
| 20 | Blocker | PARTIAL | See priority table. |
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
| 36 | Approve from notification | MISSING | Push payload is deliberately generic and opens the app (`docs/PUSH_NOTIFICATIONS.md`); no notification action buttons / inline approve in mobile, web, or backend. |
| 37 | Biometric | MISSING | No biometric/local_auth/Face ID/fingerprint unlock in `mobile/lib` or `mobile/pubspec.yaml` (fingerprint hits are push-subscription fingerprints). |
| 38 | Mention | PARTIAL | @-person / @-type pickers exist for assigning holders and references (`web/src/features/settings/PersonMentionPicker.tsx`, `TypeMentionPicker.tsx`), but no @mention of people inside paper comments/chat (`ChatPanel.tsx` has none) and no mention notification. |
| 39 | Internal comments | EXISTS | Per-paper chat/comments with edit, moderator hide, audit: `web/src/features/documents/ChatPanel.tsx`, `backend/src/application/chat-service.ts`. |
| 40 | Follow (paper) | MISSING | No follow/watcher/subscribe for a paper in backend, web, or mobile. |
| 41 | Stage permissions | PARTIAL | Role/person holder per stage plus per-person paper rights (create/receive/print/send per factory/route, `backend/src/domain/paper-permissions.ts`, `paper-permission-routes.ts`) and capabilities. No per-stage view/edit permission matrix beyond holder assignment. |
| 42 | Audit log | EXISTS | Hash-chained audit with before/after, admin UI: `backend/src/infrastructure/repositories/audit-repository.ts`, `audit-hash.ts`, `web/src/features/settings/AuditPage.tsx`. |
| 43 | Override | PARTIAL | Break-glass emergency view of one paper, capability-gated, notified and audited (`POST /documents/:id/break-glass`, `backend/src/domain/capabilities_parts/part_0.ts`). No force-approve / skip-stage override (automation explicitly refuses to move a paper past an open stage, `docs/AUTOMATION.md`). |
| 44 | E-signature | EXISTS | Approver draws/uploads a signature at approval, stored per stage/revision, printed on the voucher PDF: `backend/migrations/040_signatures_returns_statuses.sql`, `document-signature-repository.ts`, `web/src/features/documents/SignaturePad*` (`docs/FEATURES.md` #51). Note: drawn signature image, not a cryptographic/PKI signature. |
| 45 | One session + 2FA | PARTIAL | TOTP 2FA exists, opt-in per account, web + mobile, with recovery codes (`docs/TWO_FACTOR.md`, `backend/src/infrastructure/repositories/totp-repository.ts`). Single-session is not enforced: refresh-token families are revoked on password change/logout-all paths (`refresh-token-repository.ts` `revokeAllForUser`), but concurrent sessions are allowed. |
| 46 | Cycle health | PARTIAL | Dashboards/monitoring/tracking give pending-by-stage, avg decision hours, stuck papers, workload (`dashboard-service.ts`, `MonitoringPage.tsx`, `TrackingPage.tsx`); no per-cycle health score or cycle-level health view. |
| 47 | Export | EXISTS | Dashboard CSV, documents-list CSV, document PDF export/print (`docs/FEATURES.md` #22, #41, #45; `web/src/features/dashboards/DashboardsPage.tsx`). |
| 48 | Department / person reports | EXISTS | Dashboard aggregates by department (`dashboard-service.ts` `byDepartment`, CSV export), per-person waiting/avg-decision monitoring (`monitoring-service_parts/part_0.ts`, `MonitoringPage.tsx`) and per-holder workload (#9). Separate screens, not one report builder. |
| 49 | Setup assistant | PARTIAL | Onboarding experience gate, role guide, and tour exist (`web/src/features/onboarding/`, guide catalog); no admin setup wizard that walks through creating factories/users/types/cycles. |
| 50 | Tour + skip | EXISTS | Web tour with skip/finish corner (`web/src/features/onboarding/TourFlow_parts/part_7.tsx`), mobile tour where finish and skip stamp completion the same way (`mobile/lib/features/onboarding/presentation/cubit/onboarding_cubit.dart`). |
| 51 | Demo data | PARTIAL | Demo accounts/types/cycles seed exists but is development/test-only and env-gated (`SEED_DEMO`, `backend/src/infrastructure/db/seed-cli.ts`, `demo-configuration.ts`); no in-app demo tenant/data toggle for a live installation. |
| 52 | Amount in words | MISSING | No number-to-words/tafqeet in backend, web, mobile, or the voucher PDF. |
| 53 | QR | EXISTS | QR linking to the document on the voucher PDF (`backend/src/infrastructure/pdf/voucher-pdf_parts/part_1.ts`) and ETA QR payload handling (`backend/src/domain/eta/qr.ts`). |
| 54 | Recurring papers | PARTIAL | Automation `schedule` trigger can repeatedly create papers (`docs/AUTOMATION.md`); no recurring-paper UI/setting on a paper or type. |
| 55 | Email to paper | MISSING | No IMAP/inbound-email ingestion; inbound creation exists only via integration webhooks (`backend/src/application/integration-dispatch-service_parts/`). |
| 56 | Bulk approve | EXISTS | Web: selection, confirm dialog, per-document validation, signature handling (`POST /documents/bulk-approve`, `web/src/features/approvals/ApprovalsPage_parts/part_5.tsx`, `part_6.tsx`). No mobile bulk approve found. |
| 57 | Offline | PARTIAL | Local autosaved drafts (#26), idempotent writes and transport retry with backoff (`docs/FEATURES.md` #34); no offline mode, local database, or sync queue — the app needs the server. |
| 58 | Active Directory / SSO | MISSING | No LDAP/SAML/OIDC/Entra/SSO login in backend, web, or mobile. |
| 59 | Tenant copy | PARTIAL | Configuration export/import with dry-run preview moves configuration between installations (`backend/src/application/configuration-export-service.ts`, `web/src/features/settings/ConfigurationTransferPage_parts/part_3.tsx`); no in-product tenant clone (tenancy is quota/RLS groundwork, `backend/migrations/104_tenant_quotas_rls_phase2.sql`). |
| 60 | Import | PARTIAL | Archive zip bulk import (`backend/src/application/archive-import-service.ts`, mobile bulk archive sheet) and configuration import (#59); no CSV/Excel import of users or paper data. |
| 61 | Archive policy | EXISTS | Configurable auto-archive-after-days rule plus manual/scheduled filing, audited: `backend/src/application/archive-policy-service.ts`. |
| 62 | Audit export | MISSING | Audit log is list-only (`GET /audit-log` is the sole route in `backend/src/interfaces/http/routes/audit-routes.ts`); no CSV/export endpoint or UI action. |
| 63 | WhatsApp | MISSING | No WhatsApp references anywhere in the repository. |
