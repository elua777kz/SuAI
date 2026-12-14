<p><img src="docs/logo.svg" alt="SuAI" height="40"></p>

**SuAI** is an open-source irrigation intelligence platform (**early-stage MVP, v0.1.0**). It combines a FAO-56 root-zone
water balance, soil-moisture telemetry and an experimental ML forecaster in a dense,
dark, instrument-style dashboard built for daily operational decisions: *which field
needs water, how much, and when*.

![SuAI overview](docs/screenshots/overview-desktop.png)

> The screenshots show the bundled **demo dataset**: two fictional farms with synthetic,
> deterministic weather, sensors and irrigation, and the clock frozen at 2026-07-20 14:00.
> The interface marks it as **DEMO DATA** everywhere. No numbers in this repository are
> real field measurements.

## What it does

- **Irrigation recommendations**: deterministic FAO-56 water balance (Penman–Monteith ET₀,
  crop coefficients, TAW/RAW, Ks). The output is an irrigate / monitor / no-action call with
  depth, volume, duration (when the flow rate is known) and the lowest-loss window in the
  next 24 h. Every reason and warning is explained.
- **Soil-moisture telemetry**: per-depth sensor series, freshness (online / stale /
  offline), battery and signal. Fresh in-root-zone sensors override the modelled depletion,
  and the UI says which source was used.
- **Irrigation activity heatmap**: 24 h × days of measured flow. Missing data is
  distinguished from zero, with rain and sensor-gap markers.
- **Weather**: hourly telemetry and forecast, daily ET₀, wind rose. Live mode pulls from
  Open-Meteo.
- **Water analytics**: applied volume per field and day against a daily budget and the
  previous period.
- **AI Intelligence**: an experimental ridge-regression ET₀ forecast, validated
  chronologically against a persistence baseline. Its status is reported honestly; on the
  demo data it does *not* beat the baseline. It is kept visibly separate from the FAO-56
  calculations and never changes a recommendation.
- **English and Kazakh** interface. Keyboard and screen-reader support, and responsive
  layouts from 320px phones to 1920px desktops.

| Field workspace | AI Intelligence |
|---|---|
| ![Field detail](docs/screenshots/field-detail-desktop.png) | ![AI Intelligence](docs/screenshots/ai-intelligence-desktop.png) |
| **Irrigation planner** | **Weather** |
| ![Planner](docs/screenshots/irrigation-planner-desktop.png) | ![Weather](docs/screenshots/weather-desktop.png) |

| Mobile overview | Mobile field (Kazakh) | Sensors |
|---|---|---|
| <img src="docs/screenshots/overview-mobile.png" width="260"> | <img src="docs/screenshots/field-detail-mobile-kk.png" width="260"> | <img src="docs/screenshots/sensors-desktop.png" width="420"> |

## Quick start

Requirements: Python ≥ 3.11 with [uv](https://docs.astral.sh/uv/), and Node.js 20.19+ or 22.12+.

```bash
# 1. API (seeds the demo dataset on first start)
cd backend
uv sync
uv run uvicorn suai.main:app --reload          # http://127.0.0.1:8000/api/docs

# 2. Dashboard (second terminal)
cd frontend
npm ci
npm run dev                                    # http://127.0.0.1:5173
```

Single-process production run: `cd frontend && npm run build`, then start uvicorn. FastAPI
serves the built app at `/` and the API under `/api`.

### Configuration

Environment variables, all prefixed `SUAI_` (see `backend/.env.example`):

| Variable | Default | Meaning |
|---|---|---|
| `SUAI_MODE` | `demo` | `demo` seeds synthetic data and freezes the clock; `live` uses the real clock and Open-Meteo |
| `SUAI_DATABASE_URL` | `sqlite:///./suai.db` | SQLAlchemy URL |
| `SUAI_INGEST_KEY` | *(empty)* | Shared secret (`X-API-Key`) for the write endpoints: sensor ingestion and weather sync. They are disabled while it is empty |
| `SUAI_STATIC_DIR` | `../frontend/dist` | Built frontend to serve at `/` |

### Sensor ingestion

```bash
curl -X POST http://127.0.0.1:8000/api/v1/sensors/F-01-SM10/readings \
  -H "X-API-Key: $SUAI_INGEST_KEY" -H "Content-Type: application/json" \
  -d '{"readings":[{"ts":"2026-07-20T09:00:00Z","vwc_pct":27.4,"battery_pct":81,"signal_dbm":-71}]}'
```

The full API reference is in the app under **Developer API**, and as OpenAPI at `/api/docs`.

## Development

```bash
cd backend  && uv run pytest -q && uv run ruff check suai tests scripts
cd frontend && npm run typecheck && npm test && npm run build
```

- After changing the API contract, run `uv run python scripts/export_openapi.py`, then
  `npm run gen:api`. CI fails if the generated files drift.
- Browser review (optional, needs Playwright and both dev servers running):
  `node scripts/visual-review.cjs /tmp/shots` and `node scripts/interactions.cjs`.
- **Design rules are binding.** Read [`CLAUDE.md`](CLAUDE.md) and
  [`docs/design-system.md`](docs/design-system.md) before touching the UI.

## Documentation

- [Methodology](docs/methodology.md): FAO-56 equations, recommendation logic, ML validation, limitations
- [Design system](docs/design-system.md): tokens, typography, layout, widgets, chart conventions
- [Frontend architecture](docs/frontend-architecture.md)
- [Accessibility](docs/accessibility.md)
- [Roadmap](ROADMAP.md)

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), the
[Code of Conduct](CODE_OF_CONDUCT.md) and the [security policy](SECURITY.md).

## Limitations

- Kc values are FAO-56 standard values, not locally calibrated. Effective rainfall is
  simplified, and runoff and capillary rise are not modelled.
- The ML forecaster is experimental, trained on a short history, and predicts ET₀ only.
- No maps, field boundaries or satellite data.
- There is no farm/field management UI yet. Records are created in the database (or by the
  demo seeder).
- Kazakh translations should be reviewed by a native speaker.

## Data attribution

In live mode, weather data comes from [Open-Meteo.com](https://open-meteo.com/) under
CC BY 4.0. The attribution is shown on the Weather page and in the Weather Station widget.

## License

[MIT](LICENSE). Fonts: Inter and JetBrains Mono (SIL Open Font License), via Fontsource.
Icons: Lucide (ISC).
