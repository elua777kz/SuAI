# CLAUDE.md — SuAI

SuAI is an open-source irrigation intelligence platform: a FastAPI backend with FAO-56
agronomic calculations and an experimental ML forecaster, and a React dashboard.
Read this file fully before changing anything. The design section is **binding**.

---

# SuAI Design Language — MANDATORY (do not dilute, do not "modernize")

> This section is binding for every future change to the SuAI frontend.
> It supersedes all earlier visual instructions. If a request conflicts with it,
> point out the conflict instead of silently departing from it.
> Rationale and examples: `docs/design-system.md`, `docs/frontend-architecture.md`,
> `docs/accessibility.md`. Reference look: `docs/screenshots/`.

SuAI is a **dark, dense, precise agricultural intelligence operating system** —
an industrial command center / scientific instrument, in the spirit of watch-face
complications, telemetry panels, monochrome financial terminals, Bento grids and
pixel heatmaps. It has its own recognizable look. It is **not** a marketing
site and **not** a generic SaaS template. Turning it into "yet another purple SaaS
with a big Get Started button" is a regression, whatever the request says.

## Hard bans (reject in review, revert if found)

- Purple/violet gradient backgrounds, any large gradient fills.
- Glassmorphism, backdrop blur, glowing/neon borders, heavy drop shadows.
- Corner radius above 12px on cards (cards use `--radius-card` = 10px).
- Hero sections, "Get Started" CTAs, oversized marketing headlines inside the app.
- Farmer illustrations, stock imagery, cartoon or filled/duotone icon sets.
- Large saturated accent-colour areas (accents are for data, not surfaces).
- Decorative badges, decorative animation, spinners where a skeleton fits.
- Placeholder/fake charts, invented customer counts, fabricated metrics,
  fabricated field boundaries or satellite measurements.
- Generic dashboard templates / walls of identical same-size cards.
- Chart scale tricks that exaggerate water savings or model performance
  (unmarked truncated axes, inconsistent scales between compared charts, dual y-axes).

Every element must have an operational purpose. Density and legibility over air.

## Tokens (single source of truth: `frontend/src/styles/tokens.css`)

Never hard-code hex values in components. Use Tailwind utilities generated from the
tokens (`bg-surface`, `text-data-water`, `border-border`) or `var(--color-…)` in SVG.
Tailwind's default palette is reset, so `bg-purple-500` etc. do not exist — keep it so.

| Token | Value | Use |
|---|---|---|
| `--color-bg-0` | `#09090B` | app background |
| `--color-bg-1` | `#101012` | secondary background, sidebar, inputs |
| `--color-surface` | `#141416` | cards |
| `--color-surface-2` | `#1B1B1E` | elevated surface, menus, tooltips |
| `--color-border` | `#27272A` | 1px borders, gridlines (lower alpha) |
| `--color-border-strong` | `#3F3F46` | hover/active borders |
| `--color-text-1` | `#F4F4F5` | primary text, metric values |
| `--color-text-2` | `#A1A1AA` | secondary text |
| `--color-text-3` | `#8B8B94` | muted text, axis labels (AA on cards) |
| `--color-text-4` | `#71717A` | non-text marks only (fails AA as text on surface) |
| `--color-data-water` | `#22D3EE` | water, irrigation, soil moisture |
| `--color-data-ok` | `#A3E635` | healthy / optimal |
| `--color-data-ai` | `#818CF8` | ML / predictions — the only place indigo appears |
| `--color-data-warn` | `#F59E0B` | temperature, warnings |
| `--color-data-crit` | `#EF4444` | critical alerts |
| `--color-data-rain` | `#3B82F6` | rainfall |
| `--color-data-off` | `#52525B` | inactive / offline sensors |
| `--color-depth-1..3` | `#A5F3FC #22D3EE #0891B2` | soil depths, shallow → deep |

Semantic colours mean the same thing on every page (`lib/tone.ts` maps them).
Status is never conveyed by colour alone — always pair with a text label and an icon
shape (`StatusLabel`). Missing data renders differently from zero (hatched cell,
line gap, `—`), never as 0.

## Typography

- UI: Inter (variable). Numbers, units, timestamps, telemetry, technical labels:
  JetBrains Mono. Both self-hosted via `@fontsource` (OFL) with system fallbacks,
  including the `cyrillic-ext` subsets needed for Kazakh (Ә Ғ Қ Ң Ө Ұ Ү Һ І).
- `tabular-nums` on every changing number (`.num` class).
- Scale: page title 26px · section 15–16px · widget title 11px uppercase ·
  primary metric 32px (26px on phones) · secondary metric 16–20px ·
  technical label 10–11px · supporting text 12–13px.
- Numbers are visually stronger than their labels. Units are smaller and muted (`.unit`).
- Uppercase + letter-spacing only for short technical labels (`.tlabel`), never sentences.

## Layout

- App shell: collapsible left sidebar (228px expanded, 64px collapsed), compact
  56px top bar (farm/field selector, search with `/` shortcut, notifications,
  language, weather-sync status, system-health indicator, DEMO DATA marker).
- Navigation order: Overview, Farms, Fields, Irrigation Planner, Weather, Sensors,
  Water Analytics, AI Intelligence, Activity Logs, Developer API, Documentation, Settings.
- Icons: Lucide, stroke 1.5, monochrome.
- Content: `BentoGrid` — 12 columns ≥1280px, 6 at ≥768px, 2 on phones; widget spans
  3 / 4 / 6 / 8 / 12 chosen by content. Sizes must vary. 8px spacing system; 12–16px gaps.
- Cards (`Widget`): 1px border, `surface` fill, 10px radius, 12–14px padding,
  small technical header (title + source/freshness + optional action menu).
- Mobile is a real layout, not a scaled desktop: compact header with a second row
  for farm/field, 1–2 column widgets, bottom nav for primary destinations,
  focus-trapped drawer for the rest.
- No horizontal page scroll at 1920, 1440, 1280, 768, 390 and 320px. Wide tables
  scroll inside their card.

## Data integrity rules for the UI

- Every operational widget consumes real backend data. Demo mode is visibly labelled
  `DEMO DATA` (top bar, farm cards, data notices). No silent fallbacks to fake numbers.
- Every metric shows its unit, and where relevant its source and last-update time.
  Stale data is flagged as stale.
- System health shows only status reported by `/api/v1/health`; never hard-code "OK".
- Clearly separate three kinds of output, visually and in wording:
  **deterministic FAO-56 calculation** (authoritative, drives recommendations),
  **experimental ML prediction** (indigo, with model version + validation status,
  never changes a recommendation), and **generated explanation text** (currently
  rule-based templates, labelled "Template text · not LLM"; if an LLM is ever added,
  label its output as LLM-generated).
- Uncertainty intervals only when the model actually produces them (empirical hold-out
  interval, shown only with ≥ 10 validation days).
- API types come from `frontend/openapi.json` → `src/api/schema.d.ts`
  (`npm run gen:api`). Do not hand-write response types.

## Charts

- Reusable components only (`components/charts/*`: TimeSeriesChart, BarChart, Sparkline,
  RadialGauge, RangeBar, PixelMatrix, IrrigationHeatmap, DepthProfile, WindDial,
  WindowTimeline) wrapped in `ChartFrame` (text summary, table view, CSV export, legend).
  No per-page chart styling.
- Thin gridlines, muted axis labels, compact legends, explicit units, meaningful
  tooltips, visible gaps for missing data, honest scales, one y-axis per chart.
- The **Irrigation Heatmap** (24 h horizontal axis × days, small square cells,
  intensity = measured irrigation flow, markers for rain and sensor gaps, hatched
  no-data cells distinct from zero dots, day/week/month + field filters, keyboard
  navigable, row drill-down) is SuAI's signature component. Keep it prominent on Overview.

## Motion

120–220ms transitions for state changes only (sidebar, expand, tooltip, filter).
`prefers-reduced-motion` disables them. No decorative or continuous animation.
Must stay fast on modest laptops and ordinary phones.

## Languages

English and Kazakh only (`lib/i18n.tsx`; no Russian UI). Every key exists in both
dictionaries — `src/__tests__/i18n.test.ts` enforces parity. Dates and number
separators for Kazakh are produced from our own tables in `lib/format.ts`, because
browser ICU data for `kk` is incomplete (Chromium falls back to "M07 20").

## Accessibility

WCAG 2.2 AA contrast for text, visible focus rings, full keyboard navigation
(skip link, radio-group arrow keys, heatmap arrow keys, Escape closes overlays),
labelled form controls, chart text summaries + table views, status as icon + text,
primary phone navigation in a 56px bottom bar, no interactive target below 24px (WCAG 2.2 target size). Details: `docs/accessibility.md`.

## Definition of done for any frontend change

1. Uses tokens and shared components; no new one-off colours, radii or shadows.
2. Run the app and check changed pages in a real browser at desktop and mobile widths
   (`frontend/scripts/visual-review.cjs`): no console errors, no overflow,
   no clipped metrics. Exercise changed interactions (`frontend/scripts/interactions.cjs`).
3. `npm run typecheck && npm test && npm run build` and backend `pytest` + `ruff` pass.
4. If the visual language changed intentionally, update `docs/design-system.md`
   and refresh `docs/screenshots/`.

---

# Engineering notes

## Layout

```
backend/   FastAPI app (Python 3.13, uv)
  suai/agro/       FAO-56: ET0 (Penman–Monteith), crops (Kc, roots, p), soils, water balance, irrigation
  suai/ml/         experimental ridge ET0 forecaster, validated against persistence
  suai/services/   data assembly (field state, balance, recommendation), weather aggregation
  suai/weather/    Open-Meteo client (live mode)
  suai/demo/       deterministic synthetic dataset for demo mode
  suai/api/        routes (/api/v1) and Pydantic schemas = the API contract
frontend/  Vite + React 19 + TypeScript + Tailwind v4 + TanStack Query
docs/      design system, architecture, accessibility, methodology, screenshots
```

## Commands

```bash
# backend
cd backend && uv sync && uv run uvicorn suai.main:app --reload   # http://127.0.0.1:8000
uv run pytest -q && uv run ruff check suai tests
uv run python scripts/export_openapi.py        # after changing the API contract

# frontend
cd frontend && npm ci && npm run dev            # http://127.0.0.1:5173 (proxies /api)
npm run gen:api                                 # regenerate types from openapi.json
npm run typecheck && npm test && npm run build
```

With `frontend/dist` built, the backend serves the app at `/` (single process).

## Rules

- Agronomic calculations live only in `backend/suai/agro` and cite their FAO-56
  equation. Do not move calculations into the frontend.
- Demo data must stay deterministic and labelled; never present it as measured data.
- Ingestion requires `SUAI_INGEST_KEY` (constant-time compare). Never commit secrets,
  `.env` files or databases.
- All API timestamps are UTC with `Z`; the UI renders them in the farm's time zone
  (or UTC, per Settings).
