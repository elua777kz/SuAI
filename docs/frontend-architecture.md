# Frontend architecture

Vite 8 · React 19 · TypeScript 5.9 · Tailwind CSS v4 · TanStack Query 5 ·
React Router 7 · d3-scale/d3-shape (maths only; rendering is React SVG) · Lucide icons.

```
frontend/src
├── api/            schema.d.ts (generated), client.ts (types + fetch), hooks.ts (queries)
├── lib/            format, i18n, prefs, selection, csv, tone, cx, useSize
├── styles/         tokens.css — design tokens and a few utility classes
├── components/
│   ├── shell/      AppShell, Sidebar, TopBar (search, health, notifications, language), Logo, nav
│   ├── ui/         Widget + BentoGrid + Metric/Stat/KV, StatusLabel, Controls, Popover, States
│   ├── charts/     ChartFrame, Tooltip, TimeSeriesChart, BarChart, Sparkline, RadialGauge,
│   │               RangeBar, PixelMatrix, IrrigationHeatmap, DepthProfile, WindDial,
│   │               WindowTimeline, timeAxis
│   └── widgets/    one file per operational widget (data fetching + composition)
├── pages/          route components (lazy-loaded)
└── __tests__/      vitest unit tests
```

## Data flow

1. **Contract.** The backend's Pydantic schemas generate `/api/openapi.json`.
   `backend/scripts/export_openapi.py` writes `frontend/openapi.json`, and
   `npm run gen:api` turns it into `src/api/schema.d.ts`. `api/client.ts` re-exports
   named types (`FieldSummary`, `Heatmap`, …). Response types are never hand-written.
   CI regenerates the types and fails if they drift from the committed file.
2. **Fetching.** `api/hooks.ts` wraps every endpoint in a TanStack Query hook with a
   stable key. System health is polled every 60 s. Other data is cached for 60 s and refetched when the selection or range changes. Previous data stays visible during refetches. Widgets call hooks
   directly. Pages don't pass data down through layers.
3. **Selection.** `lib/selection.tsx` holds the current farm and field (persisted in
   `lib/prefs.tsx` → `localStorage`) and sets the formatting context (language + time zone).
4. **States.** `Async` renders `LoadingSkeleton`, `ErrorState` (with retry) or `EmptyState`
   consistently. There are no spinners and no silent fallback numbers.

## Widget composition

```tsx
<Widget title={t("w.soilMoisture")} span={4} meta={<StatusLabel … />} actions={…}>
  <Async q={useMoisture(fieldId)}>
    {(m) => (<>
      <Metric value={fmt(m.root_zone_vwc, 1)} unit="% VWC" tone="water" size="lg" />
      <Sparkline values={…} band={[m.target_min, m.target_max]} ariaLabel="…" />
    </>)}
  </Async>
</Widget>
```

- `Widget` owns the card chrome, header, `aria-labelledby` and dashboard customisation
  controls (move or hide in customise mode).
- `Metric`, `Stat` and `KV` own number typography. `fmt*` from `lib/format.ts` owns
  decimals, units and missing values (`—`).
- Charts receive plain arrays and own nothing but rendering and interaction.

## Centralised concerns

| Concern | Location |
|---|---|
| Colours, type scale, radii, motion | `styles/tokens.css` |
| Semantic tone → class | `lib/tone.ts` |
| Numbers, units, dates, time zones | `lib/format.ts` |
| Strings (en, kk) | `lib/i18n.tsx` |
| Chart chrome (legend, summary, table, CSV) | `components/charts/ChartFrame.tsx` |
| Time axis ticks | `components/charts/timeAxis.ts` |
| Status icon + word | `components/ui/Status.tsx` |

## Localisation

`lib/i18n.tsx` holds typed dictionaries for English and Kazakh. `t(key, params)` supports
`{param}` interpolation. Backend enums and activity codes are translated on the client
(`status.*`, `crop.*`, `log.*`, …). The backend returns codes, never prose. Tests check
key parity, placeholder parity and that every API enum value has a translation.

Kazakh dates are composed from month/weekday tables, and Kazakh numbers use space
grouping with a decimal comma. Browser ICU data for `kk` is incomplete, so this is not
left to `Intl`.

## Routing

`App.tsx` lazy-loads each page. Routes are `/`, `/farms`, `/fields`, `/fields/:id`,
`/planner`, `/weather`, `/sensors` (`?sensor=CODE` opens the detail panel), `/analytics`,
`/ai`, `/logs`, `/developer`, `/docs` and `/settings`, plus a 404 page.
`/api/*` is reserved for the backend. In development Vite proxies it. In production
FastAPI serves both the API and `frontend/dist`.

## Testing

- **Unit (vitest).** Formatting, CSV, i18n integrity, axis ticks: `npm test`.
- **Type safety.** `tsc -b` in strict mode against the generated API types.
- **Browser review (Playwright, optional).**
  - `node scripts/visual-review.cjs <outdir>` screenshots every route at 1920/1440/1280/768/390/320 and reports horizontal overflow and console errors.
  - `node scripts/interactions.cjs` exercises the sidebar, search, selectors, segmented keyboard control, chart table and CSV, customisation, notifications, language, sensor detail, log filters, UTC display, 404, mobile drawer, touch targets and the skip link.
  - Both need the dev servers running and `playwright` available.
