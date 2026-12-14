## Summary

<!-- What changes and why. Link the issue: Closes #… -->

## Checks

- [ ] Backend: `uv run ruff check suai tests scripts && uv run pytest -q`
- [ ] Frontend: `npm run typecheck && npm test && npm run build`
- [ ] API contract regenerated if changed (`export_openapi.py`, `npm run gen:api`)
- [ ] UI checked at desktop and phone widths; screenshots attached for visual changes
- [ ] New strings added in English and Kazakh
- [ ] Follows the design rules in CLAUDE.md; no fabricated data

## Screenshots

<!-- For UI changes -->
