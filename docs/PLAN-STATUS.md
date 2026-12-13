# What was asked for, and where each piece actually stands

One line per requirement, grouped by area. "Verified" means I saw it working in a real browser
(Chrome against the real API and database) and a screenshot went with the report. Everything else is
covered by automated tests only, or not built yet. Nothing is marked done on the strength of code
nobody has run.

Last updated: 2026-12-13, on branch `feat/flow-visualisation`.

## Themes and settings

| Requirement | State | Evidence / gap |
| --- | --- | --- |
| The reference palette is a selectable theme, not a hardcoded one-off | Done | `web/src/design-system/tokens/themes.css` remaps the existing token names under `[data-theme='reference']`; cream, ink, teal and brick come from the screenshots he sent. |
| The previous look stays available as another theme | Done | `light` stays the default and is unchanged. |
| Theme picker in settings | Done | `ThemePicker` on the account settings page, one card per theme with a swatch. |
| Choice kept per account, not per browser | Done | `users.theme` (migration 042), returned by `GET /me`, saved through `PATCH /me`. |
| Applied app-wide | Done | A theme effect sets `data-theme` on the document root, so every screen reads the same tokens. |
| Works in Arabic and English | English verified in a browser; Arabic not yet seen | Every new label is translated in both files; the Arabic screenshot is the next thing to capture. |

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
| Department budgets: allocated, spent, consumed, remaining | Not started | Next batch after this one. |
| CI/CD: on merge, build the backend image, the web build and the Flutter apk, publish a tagged GitHub Release with the files attached and a short changelog | Not started | The repository already has `ci.yml`, `release-web-backend.yml` and `mobile-release.yml`; they need joining into one release job on merge to main. This needs his decision: publishing a release, and any registry push, needs a token or the repository's own `GITHUB_TOKEN` permissions set for releases. I will not guess at secrets. |
