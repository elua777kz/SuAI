# Contributing to SuAI

Thanks for your interest! SuAI is an early-stage open-source project, and issues, reviews and
pull requests are welcome.

## Before you start

- Read [`CLAUDE.md`](CLAUDE.md). Its design-language section is **binding** for all UI work.
  It covers the dark industrial style, design tokens, the ban list, data-integrity rules and
  the definition of done.
- Read [`docs/methodology.md`](docs/methodology.md) before changing agronomic calculations.
- Look for an existing issue, or open one to discuss larger changes first.
- By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Development setup

```bash
cd backend  && uv sync && uv run uvicorn suai.main:app --reload
cd frontend && npm ci  && npm run dev
```

Requirements: Python ≥ 3.11 with uv, and Node.js 20.19+ or 22.12+.

## Pull request checklist

- [ ] `cd backend && uv run ruff check suai tests scripts && uv run pytest -q`
- [ ] `cd frontend && npm run typecheck && npm test && npm run build`
- [ ] If the API contract changed: `uv run python scripts/export_openapi.py` and
      `npm run gen:api`, with both generated files committed. CI checks for drift.
- [ ] UI changes are checked in a browser at desktop and phone widths
      (`node frontend/scripts/visual-review.cjs <dir>`), and the PR includes screenshots.
- [ ] New user-facing strings exist in **both** English and Kazakh (`frontend/src/lib/i18n.tsx`).
- [ ] Agronomic changes cite their source (FAO-56 equation or table, or a paper) and include tests.
- [ ] No secrets, databases or generated build output are committed.

## Rules that reviews enforce

- **No fabricated data.** Demo data must stay deterministic and labelled as demo. Never add
  invented statistics, field boundaries or satellite values.
- **Keep the three kinds of output separate.** These are deterministic calculations,
  experimental ML predictions and generated explanation text. ML must never silently change
  a recommendation.
- **Missing data is not zero.**
- **Use design tokens and shared components.** Don't add one-off colours, radii, shadows or
  chart styles.

## Commit style

Use short imperative subjects ("Add field creation API"). Keep pull requests focused, with one topic each.

## License

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).
