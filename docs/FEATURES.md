# Flow — Feature Inventory

Numbered business features with honest status. Statuses:

- **DONE** — implemented and verified end-to-end (API tests and/or live UI run with screenshots).
- **DONE-LOCAL** — implemented and verified against the local stack only; not yet exercised through the Docker compose deployment.
- **WIP** — started, not finished.
- **PLANNED** — agreed scope, not started.

## Documents and workflow

1. **Multi-type financial documents** — Purchase Requisition, Cash Disbursement Voucher, Petty Cash Voucher, each with its own dynamic form fields (text, longtext, number, date, select) defined per type. **DONE**
2. **Sequential approval pipelines** — each document type carries an ordered chain of role steps (e.g. PR: dept manager → factory manager; CDV/PCV: 9 steps through accounts, treasury and CFO). Current step is always explicit (`stepTotal` from the list API). **DONE**
3. **Approve action** — moves the document to the next step; last step marks it APPROVED. **DONE**
4. **Return with note** — a reviewer returns the document to the admin/creator with a mandatory note; the document shows as RETURNED and can be edited and resubmitted. **DONE**
5. **Drafts** — create and edit a document before submitting; drafts are visible only to their creator. **DONE**
6. **Document numbering** — automatic per type/factory/year (`PR-2026-F2-000002`), concurrency-safe. **DONE**
7. **Approvals kanban** — pipeline view grouped by stage with step dots, counts and one card per waiting document; list view for the same queue. Pixel-matched to the reference. **DONE**
8. **My Documents / All Documents** — creator view and role-scoped visibility view (`scope=visible`), both filterable. **DONE**
9. **List filters in the URL** — search (number or summary), status and type filters survive reloads and can be shared as links (spec 7.9). **DONE**
10. **Global search** — sidebar search jumps to All Documents filtered by number or summary (`⌘K`). **DONE**
11. **Document detail** — status timeline, current step, waiting-for role, fields, amounts with currency formatting. **DONE**
12. **Per-document chat** — timestamped discussion thread on each document, with hide/edit support for the author. **DONE-LOCAL**
13. **Attachments** — upload and download files on a document (local disk storage). **DONE-LOCAL** (S3/virus-scan not wired)
14. **Audit trail** — every action (create, submit, approve, return, edit) recorded with actor and timestamp. **DONE**
14a. **Withdraw document** — the creator cancels a draft or returned document (status CANCELLED). **DONE**; CFO cancel of in-review documents is **DONE** (#36).

## Communication

15. **Direct messages (Inbox)** — 1:1 conversations with role-gated initiation: managers/admins can start a DM with anyone in scope; other users can start one only with a manager/admin who shares a factory; cross-factory DMs need CFO/GM/system admin; participants can always reply. **DONE**
16. **Inbox UI** — master-detail threads (search, unread dots, previews, timestamps), composer with Enter-to-send, live polling (list 15 s, thread 5 s), mark-read on open, EN/AR, dark/light, responsive. **DONE**
17. **Document-anchored conversations** — a DM can be anchored to a document; the thread header links straight to it. **DONE**
18. **Message notifications** — a DM lands as a `dm_message` notification (sender + excerpt); clicking it opens the exact conversation. **DONE**
19. **Notification center** — unread counts, per-item and mark-all read, deep links to the document or conversation. **DONE**
20. **Sidebar badges** — live unread chips for Inbox (30 s) and Notifications (60 s), approvals queue count for approvers, my-documents count. **DONE**

## Insight

21. **Dashboards** — documents by department (count or amount), pending by stage, submitted per month, returned rate, by type; aggregated every five minutes, scoped to the viewer's factories. **DONE**
22. **Dashboard CSV export** — one-click export of every dashboard aggregate. **DONE**
23. **Home hero analytics** — submitted/pending/returned/approved KPIs with a 12-month submitted-vs-approved area chart (smooth curve, grain fill, rise animation, hover tooltip with month values). **DONE**
24. **KPI tiles** — total / waiting / submitted / returned-rate tiles on dashboards. **DONE**

## Platform

25. **Multi-factory scoping** — every list, dashboard and queue respects the active factory; an "All factories" view for cross-site roles. **DONE**
26. **Role-based access control** — 7 roles (standard user, dept manager, factory manager, purchasing, accounts admin, accountant, accounts supervisor, treasury manager, finance manager, CFO, GM, system admin) with per-site assignment. **DONE**
27. **Factory administration** — CFO can create and edit factories (code, EN/AR names). **DONE**
28. **User-site assignment** — assign users to factories via API. **DONE-LOCAL** (no admin UI yet — see #40)
29. **Full Arabic + English** — every screen translated, RTL layout, Egyptian Arabic formats for dates and numbers. **DONE** (Arabic wording not yet reviewed by a native speaker)
30. **Dark and light themes** — full token inversion, pixel-matched to the reference in dark. **DONE**
31. **Responsive layout** — desktop sidebar collapses to a drawer under 900 px; kanban scrolls horizontally. **DONE**
32. **Session auth** — login with short-lived access tokens, refresh rotation, logout; locale preference persists on the profile. **DONE**
33. **Health and readiness endpoints** — `/health` is liveness (no dependency touched); `/ready` is readiness (database, applied migrations, writable attachment storage; rate-limit store and realtime reported). **DONE**
34. **Idempotent paper creation and actions** — web and mobile send an `Idempotency-Key` per intended paper, and mobile per intended submit/approve/return; the server claims the key inside the same transaction as the work for creation and for every document action (submit, receive, approve, return, relay, purchase, pay, cancel, withdraw), so a double-submit or a retry after a timeout replays the first answer (`idempotency-replayed: true`) instead of duplicating the draft or meeting a version conflict (migration 097, 24 h retention). Mobile calls time out (20 s, 90 s for file transfers) and reads/keyed writes retry transport failures with backoff; unkeyed writes are never repeated. The new-document form autosaves its non-sensitive part (type, factory, summary, currency, text/select/date values — never figures, the on-behalf person, or credential-named fields) to the device keystore, scoped to the account, expiring after 7 days and cleared on save; Arabic-Indic numerals are accepted in number fields, refusals show inline under their field, and the keyboard's Next key walks the form with the focused field kept visible above the keyboard on small screens. Rate limits count authenticated requests per account, not per address, so a factory behind one NAT does not share one budget. **DONE**

## Accounts and document administration
- Self-registration (`/auth/register`): a new account has no roles, no factories and no document grants. It can only sign in, see its Flow ID and edit its profile.
- Access screen (finance manager, CFO, GM): grant document types and factories to an account. Approval roles can only be changed by the CFO or GM, and the finance manager cannot touch accounts that already hold approval roles. Every change is audited.
- Every user has a unique Flow ID (FL-1001...) shown with their name (document author, access screen) and an optional profile photo (PNG/JPEG/WebP up to 2 MB, checked by content, not by file name).
- Account settings page: profile, photo, language, theme, notification preferences link, read-only view of what the account can do.
- Document types admin (CFO and GM only): create and edit document types, who can create them, form fields (text, long text, number, date, choice, labels in EN and AR), required attachment count, the approval cycle (stages, role per stage, receive-then-approve) and what happens at the end. Editing a cycle makes a new workflow version: documents already in review keep the cycle they started with.
- The UI follows permissions: New document buttons and sidebar entries only appear when the account can use them.

## In progress

34. **Approval delegation** — spec 4.6: GET/POST/DELETE /delegations; a delegate acts with the delegator's authority while the delegation is active, inbox marks items "On behalf of", timeline records both names, expiry is time-based, all audited. **DONE**

## Planned (next batches)

35. **New conversation UI** — people directory inside Inbox (role-scoped contacts endpoint), opens or reuses the 1:1 thread. **DONE**
36. **Cancel document** — creator withdraw exists (see 14a); CFO/GM cancel of in-review documents with a mandatory reason: POST /documents/:id/cancel, reason stored on the document and shown in a banner, handover + audit + creator notification. **DONE**
37. **Bulk approve** — checkbox selection in the approvals list view with a confirm dialog; each document is validated individually, failures are skipped and reported in a toast. **DONE**
38. **Purchasing action** — purchasing manager (or CFO/GM) marks a requisition AT_PURCHASING as purchased with an optional supplier/reference note; the document closes APPROVED, the creator is notified, and the handover log records it. **DONE**; attach-invoice-on-purchase is covered by ordinary attachments (#13).
39. **Treasury disbursement actions** — mark an approved CDV/PCV as paid with a required reference + optional note (treasury manager/CFO, site-scoped); payment shown on the document, creator notified, handover + audit logged. **DONE**
40. **User admin UI** — Settings → Users (CFO): create users with roles/department/factories, edit roles; POST /users, PUT /users/:id/roles, GET /departments. **DONE**
41. **Document PDF export + print view** — GET /documents/:id/pdf (EN/AR HTML voucher template, QR linking to the document, approval stamps, payment block), Export PDF button on the detail page. **DONE**
42. **Duplicate as new** — one click from the document detail opens the new-document form with type, factory, summary, amount and every payload field prefilled; saves as a fresh draft. **DONE**
43. **Step SLAs** — sla_hours per workflow step (24h default, 48h for finance-heavy roles); kanban cards show waiting time and a red overdue badge past the SLA. **DONE**; waiting-longest sort on the documents list (URL sort param, longest-waiting-first via step assignment time) and longest-waiting-first ordering inside kanban columns are **DONE**.
44. **Average approval time per stage** — avg decision-hours KPI tile and per-stage bar on dashboards from step_instances assigned/decided timestamps; included in the CSV export. **DONE**
45. **Documents list CSV export** — exports the filtered list (up to 500 rows) with localized type/status/role columns. **DONE**
46. **Saved filters** — named filter sets per user: saved_filters table, GET/POST/PATCH/DELETE /saved-filters plus share/unshare with one person, role or factory (read-only for recipients; a share grants no document access), apply/save/rename/edit/share/delete from the documents list filter bar on web and mobile. The list itself filters by search, status, type, sort, creation-day range, amount range and currency, creator, current handler and factory, under one strict schema shared with saved filters. **DONE**
47. **Audit log screen** — CFO/GM view of the full hash-chained action history at /settings/audit (GET /audit-log), filterable by user and document number, paged. **DONE**
48. **Notification preferences** — per-event mute switches: notification_mutes table (migration 010), GET/PUT /notification-prefs, muted events are skipped at insert time, preferences page with optimistic toggles. Also fixed CORS to allow PUT/DELETE from the browser. **DONE**
49. **WebSocket live updates** — GET /ws (token-authenticated), pg_notify on notification commit, LISTEN forwarder to an in-process hub, RealtimeSync client invalidates badge/list query keys with backoff reconnect; badge and DM polling removed. **DONE**
50. **Flutter mobile app** — the same workflows on iOS/Android. **BLOCKED** (not started; mobile demo videos impossible until it exists)
51. **Approver signature** — an approver draws or uploads a signature at the moment of approving; document_signatures keeps it with the stage and revision, the document timeline shows it, the voucher PDF prints it beside the approver's name and the time, and GET /documents/:id/signatures/:stepNo serves it to accounts that can open the document. The requirement is set per document type and per stage by the CFO or GM. **DONE**
52. **Return destination in the cycle** — each stage names where a return sends the paper (back to the writer, or through Accounts Admin who relays it). The stage-number rule that used to live in code (`DIRECT_RETURN_MAX_STEP`) is gone; migration 040 keeps existing cycles behaving exactly as before. **DONE**
53. **Admin-defined status list per document type** — every type carries an ordered list of statuses (draft, one per stage, then returned / at purchasing / approved / paid / cancelled) with English and Arabic labels the CFO or GM renames and reorders; the document shows its current status from that list, so anyone can see where a paper stands. **DONE**
54. **A connection belongs to a person** — each account connects its own ETA, its own Microsoft 365, its own anything: the integration, its endpoints and its tokens carry an owner, a connection is personal by default, and an owner shares it with one person, one role or one factory and takes the share back. The screens, the menu entry and the send button on a paper appear only when the person has a connection they can use, with an invitation to connect for the people who may connect one. The sealed secret is never returned to anybody, an administrator included, who sees only that a connection exists, whose it is and whether it is healthy. Suspending or deleting an account revokes the connections it owns with a reason code and leaves every paper intact, and every use is recorded with who used it, whose connection it was, for what and the outcome. Migration 084. **DONE**
55. **Navision sign-in kinds and archive** — a source names how it signs in: Windows (NTLM, domain-aware), NavUserPassword (Basic with the web-service access key), Bearer, or none; the secret is sealed and a configured Authorization header can no longer shadow it. **Test sign-in** probes one record and names the failure (refused sign-in, missing record set, certificate, unreachable, not OData). Archive → Navision reads papers live through the reader's own connection — or one shared with them — so NAV's own permissions decide what the account sees; filter by text, type and date; every browse is audit-logged with the connection owner. Archive search itself gains document-date and filed-on ranges, filed-by-me, creator, with/without files and ordering, and search covers type, factory, filer and date. Migration 094. Built and mock-tested; live NAV proof is docs/INTEGRATIONS_LIVE_TEST.md. **DONE (live test pending)**
56. **Portal** — a screen named Portal: sign in with a Tax Portal user, see that company's papers filtered by text, type and date, open the PDF, print it or download it. The sign-in is sealed per person and company, nobody else reads through it, and connect/list/open/disconnect are audit-logged. Built against the contract in `portal-client.ts` with a mock ETA portal in tests; the screen says it has not been called on the real portal yet, because ETA publishes no portal-user API — the live mapping is in docs/INTEGRATIONS_LIVE_TEST.md. Migration 094. **DONE (live test pending)**
57. **True/false canvas routing** — a condition stage carries exactly one true and one false connection, validated on save (field/operator/value, both sides, no plain or duplicate edges); the runtime follows the canvas edges themselves, so a paper never walks through the side it did not take, and a missing/unreadable side refuses the decision naming the stage instead of falling back to the next stage number. Rewiring a side or changing a condition versions the cycle for papers in flight. **DONE**
58. **Dependent papers, live codes** — a spawned paper inherits the fields its type shares with the parent (and the amount when its type asks for one); parent/child codes, type codes and states are read live through the link, never copied, and editing a parent updates a dependent draft still carrying its summary in the same transaction. **DONE**
59. **Portal control + per-user links both ways** — Portal papers can be accepted, rejected or cancelled (with a reason) from inside Flow through the owner's own sign-in, audit-logged, on web and mobile; a personal Navision/ERP link pulls the owner's records in and pushes the owner's own papers back out, and mappings link to the document type itself (`doc_type_id`, migration 101), not to a copied code. Portal action is built against the `portal-client.ts` contract with a mock in tests. **DONE (live test pending)**
