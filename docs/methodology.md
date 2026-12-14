# Methodology

SuAI separates three kinds of output and labels each one in the interface:

| Kind | Where | Role |
|---|---|---|
| **Deterministic calculation** | `backend/suai/agro` | FAO-56 water balance. Drives every irrigation recommendation. |
| **Experimental ML prediction** | `backend/suai/ml` | ET₀ forecast, validated against a baseline. Shown in indigo. Never changes a recommendation. |
| **Generated explanation text** | `backend/suai/api/routes.py` → UI templates | Built from rule codes with fixed templates. No language model is used. |

Reference: Allen R.G., Pereira L.S., Raes D., Smith M. (1998). *Crop evapotranspiration — Guidelines for computing crop water requirements.* FAO Irrigation and Drainage Paper 56.

## 1. Reference evapotranspiration (ET₀)

`agro/et0.py` implements daily FAO-56 Penman–Monteith (eq. 6):

- Saturation vapour pressure from Tmax and Tmin (eqs. 11–12), actual vapour pressure from RHmax/RHmin (eq. 17).
- Slope of the vapour pressure curve (eq. 13), psychrometric constant from elevation (eqs. 7–8).
- Extraterrestrial radiation from latitude and day of year (eqs. 21–25), clear-sky radiation (eq. 37).
- Net shortwave radiation with albedo 0.23 (eq. 38) and net longwave radiation (eq. 39).
- Soil heat flux G = 0 for daily steps (eq. 42).
- Wind measured at another height is converted to 2 m (eq. 47).

Hourly weather is aggregated to farm-local calendar days (`services/weather.py`). A day counts as complete only when at least 20 hours are present. Incomplete days are flagged and excluded from ML training.

Tested against FAO-56 Example 18 (Brussels, 6 July: ET₀ ≈ 3.9 mm/day) in `tests/test_et0.py`.

## 2. Crop water use

- Single crop coefficient Kc with standard values from FAO-56 Table 12. Kc is linearly interpolated in the development and late-season stages (eq. 66).
- Stage lengths follow typical Central Asian planting dates. They should be calibrated locally.
- Rooting depth grows linearly from Zr,min to Zr,max over the development stage.
- ETc = Kc × ET₀. Adjusted ETc = Ks × Kc × ET₀.

| Crop | Kc ini / mid / end | Stages (days) | Zr max (m) | p |
|---|---|---|---|---|
| Maize | 0.30 / 1.20 / 0.35 | 30-40-50-30 | 1.00 | 0.55 |
| Potato | 0.50 / 1.15 / 0.75 | 25-30-45-30 | 0.50 | 0.35 |
| Sugar beet | 0.35 / 1.20 / 0.70 | 25-35-50-50 | 0.90 | 0.55 |
| Cotton | 0.35 / 1.18 / 0.60 | 30-50-60-55 | 1.20 | 0.65 |
| Tomato | 0.60 / 1.15 / 0.80 | 30-40-40-25 | 0.80 | 0.40 |
| Wheat | 0.30 / 1.15 / 0.25 | 20-25-60-30 | 1.20 | 0.55 |

## 3. Root-zone water balance

`agro/water_balance.py`, daily step:

- TAW = 1000 (θFC − θWP) Zr (eq. 82), with θFC and θWP from FAO-56 Table 19 for 8 soil textures.
- RAW = p · TAW (eq. 83). p is adjusted for evaporative demand: p = p_table + 0.04 (5 − ETc), clamped to 0.1–0.8.
- Dr,i = Dr,i−1 − Pe,i − Ii + ETc,adj,i (eq. 85), clamped to 0 ≤ Dr ≤ TAW. Deep percolation is the excess above field capacity.
- Ks = (TAW − Dr) / (TAW − RAW) when Dr > RAW, otherwise 1 (eq. 84).
- Effective rainfall (simplified): rain below 2 mm/day is ignored, and 85 % of the rest infiltrates. Runoff and capillary rise are not modelled. This is listed as a limitation in the UI.
- Net irrigation depth = gross depth × application efficiency.

**Sensor assimilation.** When fresh soil-moisture sensors (reading younger than 3 h) sit inside the current root zone, current depletion is computed from their mean VWC: Dr = 1000 (θFC − θ) Zr. Otherwise the modelled balance is used. The UI states which source was used. The sensor-minus-model difference is reported as a data-quality signal.

## 4. Irrigation recommendation

`agro/irrigation.py`:

- **Irrigate** when Dr ≥ RAW now, or when Dr + ETc(next 24 h) − rain(next 24 h) ≥ RAW. Net depth = Dr − forecast rain, which refills the root zone to field capacity.
- **Monitor** when the projected depletion is at least 70 % of RAW.
- **No action** otherwise.
- Gross depth = net / application efficiency. Efficiencies: drip 0.90, center pivot 0.85, sprinkler 0.75, furrow 0.60.
- Volume (m³) = gross depth (mm) × area (ha) × 10.
- Duration = volume / configured flow rate. Without a flow rate the UI warns that duration cannot be calculated and never guesses one.
- Window: the start hour in the next 24 h that minimises wind (weighted 3× for sprinkler and pivot) plus solar radiation, skipping hours with rain above 0.5 mm. A single session is capped at 12 h. Longer requirements carry a "split across windows" warning.

## 5. Experimental ML forecaster

`ml/et0_forecaster.py` (`suai-et0-ridge` 1.0.0):

- **Target:** daily ET₀ for horizons +1, +2 and +3 days, with one direct ridge regression per horizon (α = 1, standardised features).
- **Features:** today's and yesterday's ET₀, Tmax, Tmin, mean RH, wind at 2 m, solar radiation, precipitation, and seasonal sin/cos of day of year.
- **Validation:** chronological split, with the last 25 % of complete days as hold-out (no shuffling). The baseline is persistence (tomorrow's ET₀ = today's).
- **Status:** `validated` only if skill = 1 − MAE/MAE_baseline > 0.05 at every horizon. Otherwise `not_better_than_baseline`. With fewer than 25 complete days the status is `insufficient_data`.
- **Interval:** the 95th percentile of absolute hold-out errors, reported only with ≥ 10 hold-out days.
- The data fingerprint (SHA-256 of the training data) and the last training day are returned with every prediction.

On the bundled demo dataset the model does **not** beat persistence. The UI reports that honestly.

## 6. Demo dataset

`demo/generator.py` produces a deterministic, synthetic dataset:

- Two fictional farms and five fields, with 8 weeks of hourly weather and sensor readings.
- Night-time irrigation sessions and several engineered faults: a sensor outage, an offline sensor with a low battery, and a stale sensor.

The clock is frozen at 2026-07-20 14:00 (UTC+5). Every demo record is marked, and the interface shows **DEMO DATA**. Live mode (`SUAI_MODE=live`) uses Open-Meteo weather (CC BY 4.0, attribution shown) and authenticated sensor ingestion.

## Known limitations

- Kc values are FAO standard values, not locally calibrated. There is no dual-Kc evaporation component.
- Effective rainfall is simplified. Runoff and capillary rise are neglected.
- The ML model has a short training history and predicts ET₀ only. Soil water is always computed deterministically.
- No field boundaries, maps or satellite data are stored or shown.
