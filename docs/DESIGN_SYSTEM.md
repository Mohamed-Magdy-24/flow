# Flow design system

The look of Flow, written down so both clients can be built from one set of decisions instead of one
screen at a time. This document is the contract: a screen picks a role, a step and a motion duration
from here, and never types a colour, a size or a duration of its own.

The system is additive. Every role name the product already used (`--color-bg`, `--color-surface`,
`--color-text`, `--radius-md`, `--text-sm`, …) still exists and still means what it meant, so no screen
lost anything when the system landed. What changed is the value behind those names, and the number of
choices available.

---

## 1. Direction: a document control room

Flow is the paper system of a factory. The interface is drawn to look like the thing it manages: ruled
sheets, stamped statuses, tabular figures, a machined rail. Three rules follow from that and they decide
almost every screen:

1. **Structure is drawn, not floated.** A plate sits on the canvas with a hairline border. Shadows are
   reserved for what genuinely leaves the page (a dialog, a menu, a toast). This is the single biggest
   difference from the previous look, which stacked soft-shadowed rounded cards and read like a template.
2. **A figure gets a label, not a heading.** Small tracked uppercase labels sit above or beside the
   number they name. The number is large, tabular, and tight. Nothing is bolded "for emphasis".
3. **One accent, and it means "live".** The accent marks where the paper is now, the control the screen
   exists for, and the series on a chart. Meaning colours (approved, waiting, refused, in the system) are
   separate from the accent and are never used decoratively.

The previous look also carried a black-to-grey gradient on the active nav item and pill-shaped
everything. Both are gone: a pill now means a status, not a container.

---

## 2. Tokens

Tokens live in `web/src/design-system/tokens/` and are mirrored for the phone in
`mobile/lib/core/theme/tokens.dart`. The phone reads the same names and the same values; a screen on
either client picks from the same list.

### 2.1 Colour

Four ramps, each a measured scale (`ramp.css`):

| Ramp | Purpose |
| --- | --- |
| `--ramp-ink-50 … 950` | cool graphite: structure, text, the control plate |
| `--ramp-paper-50 … 500` | warm neutral: canvas, plates, rules |
| `--ramp-steel-50 … 900` | default accent |
| `--ramp-cobalt-50 … 900`, `--ramp-clay-50 … 900` | alternate accents |
| `--ramp-green / amber / red / blue` | meaning: approved, waiting, refused, in the system |

No component uses a ramp value. A component uses a **semantic role**, and the theme decides what that
role is worth:

| Role | Light (Paper) | Dark (Nightshift) |
| --- | --- | --- |
| `--color-bg` / `--color-canvas` | `paper-100` `#f7f7f4` | `ink-950` `#0b0e10` |
| `--color-surface` | `paper-50` `#fcfcfa` | `#12171a` |
| `--color-surface-muted` | `paper-200` | `#0e1214` |
| `--color-surface-hover` | `paper-300` | `#1b2226` |
| `--color-rule` / `--color-border` | `paper-400` `#d9d9d2` | `#232b30` |
| `--color-rule-soft` | `paper-300` | `#1a2125` |
| `--color-text` | `ink-900` `#11151a` | `#e9ecee` |
| `--color-text-muted` | `ink-500` | `#9ba5ac` |
| `--color-text-subtle` | `ink-400` | `#79848b` |
| `--color-accent` | `steel-700` `#0f514b` | `steel-300` `#6bbab2` |
| `--color-accent-ink` | `#f6fbfa` | `#06211f` |
| `--color-success` / `--color-warning` / `--color-danger` / `--color-info` | `green-500` / `amber-500` / `red-500` / `blue-500` | `-300` steps of the same ramps |
| `--color-hero-bg` | `ink-900` | `#10161a` |

Chart colours are roles too (`--chart-grid`, `--chart-line`, `--chart-compare`, `--chart-fill-top`), so a
chart follows the theme without knowing which theme it is in.

### 2.2 Themes

Set on `<html>` as `data-theme`:

- `light` — **Paper**. The default: warm neutral canvas, drawn plates, ink text.
- `dark` — **Nightshift**. Graphite canvas, plates one step up, one bright accent.
- `reference` — **Cream**. The cream, ink and teal palette from an earlier review, kept whole because an
  account may already be on it. A saved choice keeps working.

Accent is a **second axis**, set as `data-accent`: `steel` (default), `cobalt`, `clay`. It remaps only
the accent roles, so any theme can be worn with any accent. The cream palette carries its own ink and
brick, so the accent control is disabled there and says why rather than pretending to change it.

### 2.3 Type

One family, `Manrope` (bundled in both clients; variable, 200–800), and one mono for identifiers and
machine text.

| Step | Size | Use |
| --- | --- | --- |
| `--text-2xs` | 11px | labels, column heads, stamps |
| `--text-xs` | 12px | captions, secondary metadata |
| `--text-sm` | 13px | secondary text, table body |
| `--text-md` | 14px | body — the base |
| `--text-lg` | 17px | lead paragraph, dialog title |
| `--text-xl` | 20-22px fluid | a figure inside a card |
| `--text-2xl` | 24-28px fluid | a counter |
| `--text-display` | 28-36px fluid | page title |
| `--text-hero` | 36-48px fluid | the one figure on a control plate |

The figure steps are fluid (`clamp()`): they ease between the phone and desktop measures with
the viewport and land exactly on the steps above at both ends, instead of snapping at a
breakpoint. The label and body steps stay fixed; on a phone the two label steps come up so
nothing reads smaller than 12px.

Weights 400 / 500 / 600 / 700 only. Tracking: `--tracking-tight` (-0.022em) for titles,
`--tracking-label` (0.09em) for the tracked labels, `--tracking-figure` (-0.03em) for large numbers.
Every figure in the product is `tabular-nums`, so a column of numbers lines up.

### 2.4 Spacing, radii, elevation, motion

- **Spacing**: a 4px base — `--space-1` 4, `2` 8, `3` 12, `4` 16, `5` 20, `6` 24, `7` 28, `8` 32, `10` 40,
  `12` 48, `16` 64. Frame sizes: rail `clamp(13.5rem, 16vw, 15rem)` (it gives width back on a
  small laptop), top bar 3.5rem, content max 88rem, control 2.25rem, touch target 2.75rem.
  Frame spacing is fluid too: `--page-pad-inline` 16-24, `--page-pad-block` 20-28, `--page-gap`
  and `--card-pad` 16-20, one ramp from phone to wide monitor.
- **Breakpoints** (written out in each query; custom properties cannot be read there): 480 small
  phone, 640 phone, 900 drawer + touch, 1100 columns collapse. A screen adds a local breakpoint
  only where its own grid genuinely breaks elsewhere. Touch sizing keys off `(pointer: coarse)`
  as well as width, so a landscape tablet or touch laptop gets the 44px target at any width.
- **Radii**: `xs` 3, `sm` 5, `md` 7, `lg` 11, `xl` 16, `pill` 999. A plate is `lg`, a control is `sm`, and
  a pill exists only for a status dot or a count.
- **Elevation**: `--elev-1` for a hovered plate, `--elev-2` for a card that lifts, `--elev-3` for a dialog,
  a menu and a toast. Everything else is a rule.
- **Motion**: `--duration-1` 90ms (press), `-2` 150ms (hover, state you caused), `-3` 240ms (something
  arriving), `-4` 420ms (a panel), `--duration-reveal` 520ms (a chart drawing itself),
  `--duration-flow` 2600ms (a paper travelling an edge on the cycle). Easing: `--ease-standard`
  (0.2, 0, 0, 1), `--ease-out` (0.16, 1, 0.3, 1), `--ease-in-out`, `--ease-flow`, `--ease-spring`
  (a live arrival settling). Motion is always full: there is no reduced-motion mode, and the
  document screen shows the paper's live state only - no play, scrubber or replay anywhere.

---

## 3. Two rules that are not about colour

### 3.1 One numeral system

**Rule: Latin (ASCII) digits everywhere, in both languages, with Latin thousands and decimal
separators. Arabic-Indic digits are gone from the product — dates, counts, percentages, money and
identifiers alike.**

Arabic keeps its words: month names, day names, and the currency where it is written out. What it does
not keep is its own digits. A screen is never half one system and half the other, which is what the
product did before this change (Arabic-Indic dates beside Latin money on the same row).

Why Latin, and why for everything: Flow is an accounting system. A figure is copied into Excel, printed
on a sheet that gets signed, and read against an ERP and a supplier invoice. A Latin figure is
unambiguous in all three, and it is the only choice that can be applied to dates and counts as well as
money without creating the mix again.

Money always carries its ISO code in Latin letters after the figure — `175,800.00 EGP`, never `ج.م.` —
because the code is what a reader checks against a bank line.

Implemented in one place, `web/src/shared/format.ts`: `appLocale()` returns `ar-EG-u-nu-latn` for Arabic
and `en-GB` for English, and every date, figure and amount formatter takes its locale from there. The
phone does the same through `intl` with the same locale tag. A screen that formats a number without
`appLocale` is a bug, not a choice.

### 3.2 "Not set" is not zero

On the budgets screen a department may have **no allocation** for a type, and no allocation means *no
limit*, not *no money*. That distinction stays visible: an unallocated line renders the words
`budgets.noLimit` ("Not set" / «غير محدد»), never `0.00`, and never a full or empty progress bar that
implies a budget exists. The same rule applies anywhere a limit, a target or a rate is missing: the
screen says it is not set, and does not print a number that reads as a real zero.

---

## 4. Components

`web/src/design-system/components/`. One folder per component, styles from roles only.

- **Button** — `primary` (accent, one per screen), `secondary` (drawn), `ghost` (quiet), `danger`
  (outlined, never filled).
- **Card** — a plate: surface, hairline, `lg` radius, no shadow. Its title is a tracked label with a rule
  running to the edge, so the figure under it is the first thing read.
- **Badge** — a status stamp: squared, 11px, tracked, meaning-tinted. Not a pill, not the loudest thing
  on a row.
- **Table** — ruled sheet: sticky tracked head on the muted surface, hairline rows, tabular figures, and
  an accent edge on the hovered row.
- **Field** — 38px control, hairline, accent focus ring; labels are tracked labels.
- **Tabs** — accent underline that grows from the centre.
- **Chart** — `AreaChart` (time series with a dashed comparison and a crosshair readout), `ColumnChart`
  (period series with a ruled scale and the current period in the accent), `BarChart` (ranked list),
  `PieChart` (donut from the accent ramp, with share in the legend), `Sparkline`, `ProgressRow`. All
  measure their container with `ResizeObserver` and draw at real pixel sizes, so a label is never 6px.
- **Motion** — `StepTimeline` (live position only), `DotMatrix`, `NetworkGraph`, `StatCards`, `useCountUp`.

## 5. Layout

- **Rail** (`Sidebar`): brand, factory scope, search, then groups as a rule with a word on it. The active
  item is a soft accent plate with a 2px accent bar on the rail edge — a filed tab, not a gradient pill.
- **Bar** (`Topbar`): crumbs, factory scope, clock in mono with a live dot, language, bell, and one accent
  button.
- **Content**: max 88rem, fluid padding and gap (above), and a page header that ends in a rule;
  on a phone its actions take the full row under the title. Tables tighten in the shared Table
  component on small screens and scroll inside their plate; the pager wraps.
- **Phone**: the rail becomes a drawer (84vw, overlay + scrim), controls grow to the 44px touch target,
  the two label steps come up to 12px, and nothing depends on hover. Heights use `dvh` and insets
  respect the safe area, so browser chrome and notches never cover the frame.
- **Phone client**: the same frame in Dart - compact / medium (600) / expanded (840) steps, page
  padding 16/24/32, content centred at 880 on an expanded frame, drawer at most 84% of the width,
  and the system text size honoured within 0.85-1.3 so drawn plates do not break apart. The dark
  palette mirrors the web's widened nightshift ladder value for value.

## 6. What is not done yet

- The phone client mirrors these tokens in `mobile/lib/core/theme/`; its screens are being brought over
  in the implementation stage, not this one.
- The cycle canvas (`CanvasBoard`) keeps its editor; the live position of a paper on it, with flow along
  the edges, is the next piece.
