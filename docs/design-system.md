# SuAI design system

SuAI looks and behaves like an instrument panel for irrigation: a dark, dense, precise
command center. The binding rules are summarised in [`CLAUDE.md`](../CLAUDE.md). This
document explains them and shows how they are implemented.

![Overview](screenshots/overview-desktop.png)

## Principles

1. **Data first.** Numbers are the largest, brightest elements on a card. Labels are small
   and muted. Units follow the number in a smaller, muted mono face.
2. **Every pixel has a job.** No hero areas, illustrations, decorative badges or glow.
   If an element doesn't answer an operational question, remove it.
3. **Colour carries meaning, not decoration.** Accent colours are reserved for data and
   operational state. Surfaces stay neutral charcoal.
4. **Honesty.** Missing data looks missing. Demo data is labelled. ML output is
   separated from calculations. Scales are never stretched to flatter results.
5. **Density with rhythm.** Card sizes vary with their content (Bento grid). Spacing
   follows an 8px system, tight inside cards and 12–16px between them.

## Colour tokens

Defined once in `frontend/src/styles/tokens.css` inside Tailwind's `@theme`.
The default Tailwind palette is reset (`--color-*: initial`), so a stray `bg-purple-600`
fails to compile into anything.

### Surfaces and text

| Token | Hex | Contrast on surface | Use |
|---|---|---|---|
| `bg-0` | `#09090B` | — | page background |
| `bg-1` | `#101012` | — | sidebar, inputs, segmented controls |
| `surface` | `#141416` | — | cards |
| `surface-2` | `#1B1B1E` | — | menus, tooltips, active rows |
| `border` | `#27272A` | — | 1px card borders, table rules, gridlines at reduced alpha |
| `border-strong` | `#3F3F46` | — | hover, active segment, focus-adjacent outlines |
| `text-1` | `#F4F4F5` | 16.7 : 1 | values, headings |
| `text-2` | `#A1A1AA` | 7.2 : 1 | body and secondary text |
| `text-3` | `#8B8B94` | 5.5 : 1 | muted labels, axis text |
| `text-4` | `#71717A` | 3.8 : 1 | **non-text marks only** (ticks, hatching) |

The specification's muted text colour `#71717A` fails WCAG AA for small text on `#141416`.
It is kept as `text-4` for marks, and muted *text* uses `#8B8B94`.

### Semantic data colours

| Token | Hex | Meaning | Contrast on surface |
|---|---|---|---|
| `data-water` | `#22D3EE` | water, irrigation, soil moisture | 10.2 : 1 |
| `data-ok` | `#A3E635` | healthy / optimal / online | 12.2 : 1 |
| `data-ai` | `#818CF8` | machine-learning output (only use of indigo) | 6.2 : 1 |
| `data-warn` | `#F59E0B` | temperature, warnings, stale | 8.6 : 1 |
| `data-crit` | `#EF4444` | critical, offline with impact, TAW line | 4.9 : 1 |
| `data-rain` | `#3B82F6` | rainfall | 5.0 : 1 |
| `data-off` | `#52525B` | inactive sensors (fills only) | 2.4 : 1 |
| `depth-1..3` | `#A5F3FC` `#22D3EE` `#0891B2` | soil-moisture depths, shallow → deep | — |

`lib/tone.ts` maps a semantic *tone* (`water`, `ok`, `ai`, `warn`, `crit`, `rain`, `off`)
to static Tailwind classes. Tailwind only generates classes it can see literally, so
tones are never interpolated into class names.

The semantic palette is fixed by the specification. Red/green-like pairs are never the
only cue: statuses are rendered by `StatusLabel` as **icon shape + word**
(circle-check / triangle / octagon / slashed circle), and heatmap states use different
*shapes* (dot, filled square, hatching, corner wedge, underline).

## Typography

| Role | Face | Size | Notes |
|---|---|---|---|
| Page title | Inter 600 | 26px (22px on phones) | one per page |
| Section / card title | JetBrains Mono, uppercase `.tlabel` | 11px, +0.08em | short technical labels only |
| Primary metric | JetBrains Mono 500 | 32px (26px on phones) | `.num` → `tabular-nums` |
| Secondary metric | JetBrains Mono | 16–20px | |
| Unit | JetBrains Mono `.unit` | 11–12px, `text-3` | always after the value |
| Body / supporting | Inter | 12–13px | |
| Axis text | JetBrains Mono `.axis-text` | 10px, `text-3` | |

Fonts are self-hosted through `@fontsource` (SIL Open Font License) with system
fallbacks. Inter Variable and JetBrains Mono ship `cyrillic` and `cyrillic-ext` subsets,
which cover Kazakh letters (Ә Ғ Қ Ң Ө Ұ Ү Һ І).

## Layout

- **Shell.** The sidebar is 228px (64px collapsed) and holds the operate, analyse and system
  groups. The top bar is 56px and holds the farm/field selector, search (`/`), the DEMO DATA
  marker with the scenario clock, weather sync, system health, notifications and language.
- **Bento grid.** `BentoGrid` has 12 columns at ≥1280px, 6 at ≥768px and 2 on phones,
  with `grid-flow-row-dense`.
  `Widget span={3|4|6|8|12}` sets the desktop width. Compact span-3 metrics pair up on
  phones, and everything else is full width.
- **Cards.** 1px border, `surface`, 10px radius, header 40px with an uppercase title, meta
  (source, freshness, range) and an optional `…` action menu. Body padding is 12–14px.
- **Mobile.** A second header row holds the farm and field selects. The bottom nav has Overview,
  Fields, Irrigation, Sensors and More (a drawer). Main content reserves space for the bottom
  nav. Wide tables become stacked lists below 1024px or scroll inside their card.

## Widgets

| Widget | Shows | Key visual |
|---|---|---|
| Soil Moisture | root-zone VWC, target band, 7-day min/max, freshness, status word | sparkline with target band |
| Water Consumption | today vs yesterday, 7-day bars, budget line, remaining | bar chart + reference line |
| Irrigation Demand | volume, duration (if flow known), window, ETc, reasons, warnings | metric + key/value grid |
| Weather Station | temperature, RH, wind + direction, rain, radiation, ET₀, source | wind dial, 48 h curve |
| Sensor Network | registered/online/stale/offline, battery, signal | pixel matrix per field |
| Root Zone | Dr vs RAW/TAW, Ks, VWC vs PWP/refill/FC | radial gauge + range bar |
| AI Prediction | ML vs FAO-56 demand, horizon, MAE vs baseline, model, status | paired bars in indigo/grey |
| System Health | API, DB, weather provider, ingest, last sync, version | status labels (backend-reported) |
| Irrigation Activity | 24 h × N days measured flow | **signature pixel heatmap** |

## Charts

All charts are original SVG components in `components/charts`, wrapped in `ChartFrame`:

- **Legend** for ≥ 2 series, with line/dash/bar/band swatches.
- **Text summary** (`aria-describedby`) and a **table view** toggle with the exact values.
- **CSV export** of exactly the rendered rows.
- **Tooltip** on hover/focus with the timestamp in the farm time zone and every series value with its unit.

Conventions:

- **Gridlines and axes.** Hairline gridlines (`border` at reduced alpha). Muted 10px mono axis labels. The unit is written above the y-axis.
- **One y-axis.** Measures with different units go in separate stacked charts (Weather page, water balance panel).
- **Missing data.** `null` values break lines (no interpolation). Bars with no data are hatched outlines. Heatmap cells without readings are hatched, unlike zero-flow dots.
- **Forecasts.** Dashed lines or dimmed bars, separated from history by a "NOW" rule.
- **Honest scales.** Volume and depth axes start at zero. Temperature and VWC may use a padded extent, which is labelled on the axis. Compared charts share their scale.

### Irrigation heatmap (signature component)

`IrrigationHeatmap` puts 24 hourly columns against one row per day:

| Mark | Meaning |
|---|---|
| filled square, 5-step cyan ramp | measured flow (m³/h) |
| small dot | zero flow (sensor/meter reporting, no irrigation) |
| hatched square | no reading (missing ≠ zero) |
| blue corner wedge | rain recorded that hour |
| amber underline | sensor gap (field sensor interruption) |

The row total is shown at the right. Filters cover range (1D / 7D / 14D / 30D) and field.
The grid is keyboard navigable (arrow keys move a focus cell and announce its value).
Clicking a row drills down to that day. Below 560px width it switches to a compact cell
size and drops the totals column.

## Motion

Transitions use `--duration-fast` (120ms) and `--duration-base` (180ms) with an ease-out
curve, applied to colour, width (sidebar) and opacity only. `prefers-reduced-motion: reduce`
sets every transition to 0ms. Nothing animates continuously. Skeletons are static blocks.

## Logo

The mark is a water drop (irrigation) outlined in `data-water`. It contains three
horizontal strata, read as soil layers or a sensor depth profile, and a single green node
for monitoring. It sits on `bg-0` with a 7px radius tile and appears as the favicon, the
sidebar mark and `docs/logo.svg`. It is an original drawing.
