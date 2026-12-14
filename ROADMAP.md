# Roadmap

SuAI is at **v0.1.0, an early-stage MVP**. It runs end to end on a synthetic demo dataset.
The items below are the known gaps on the way to real-world pilots. Each one has a GitHub
issue. Priorities can change with feedback.

## Next: make live mode trustworthy

- **Live weather validation.** Run `SUAI_MODE=live` against Open-Meteo and compare daily
  ET₀ with a reference station or FAO-56 worked examples. Document the error.
- **Farm and field management.** Add API endpoints and UI to create and edit farms, fields
  and sensors, which are seeded or database-only today.
- **Real agricultural datasets.** Replace or augment the synthetic demo data with openly
  licensed field measurements (soil moisture, irrigation logs, weather) to validate the
  water balance and recommendations.

## Then: usability for pilots

- **Map integration.** Show field locations and user-drawn boundaries with a properly
  licensed map provider and attribution. Never fabricate boundaries.
- **Kazakh translation review.** A native speaker should review all UI strings and terminology.
- **Accessibility testing.** Add an automated axe-core audit in CI and run manual screen-reader
  passes (NVDA, VoiceOver).
- **Authentication for read endpoints** and per-farm access control for multi-user deployments.

## Later

- Locally calibrated crop coefficients and stage lengths. Dual-Kc evaporation.
- Better effective-rainfall and runoff models.
- An ML soil-moisture forecaster, only if it beats a deterministic baseline on held-out real data.
- An optional explanation assistant, clearly labelled as LLM-generated and grounded in the
  deterministic results.

## Not planned

- Fabricated metrics, invented impact numbers or decorative "AI" features without
  validated value.
