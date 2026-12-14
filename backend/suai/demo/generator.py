"""Deterministic synthetic dataset for demonstration and tests.

Everything produced here is DEMO DATA: two fictional farms in southern Kazakhstan with
plausible mid-summer weather, soil-moisture sensors and irrigation events. The soil
moisture series are produced by running the same FAO-56 water balance that the
application uses, hour by hour, so the dataset is internally consistent. It is not
a measurement of any real farm.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import date, datetime, timedelta

import numpy as np
from sqlalchemy.orm import Session

from ..agro.crops import CROPS, adjusted_depletion_fraction, crop_state
from ..agro.et0 import extraterrestrial_radiation
from ..agro.irrigation import APPLICATION_EFFICIENCY
from ..agro.soils import SOILS
from ..agro.water_balance import total_available_water
from ..clock import now as clock_now
from ..models import (
    ActivityLog,
    Farm,
    Field,
    IrrigationEvent,
    ProviderStatus,
    Sensor,
    SensorReading,
    WeatherHour,
)
from ..services.weather import aggregate_daily, local_midnight_utc, to_local

HISTORY_DAYS = 56
FORECAST_DAYS = 7
SESSION_H = 10  # longest single night session, hours
FURROW_SIM_FLOW = 2000.0  # m³/h used only to simulate furrow sets (no flow meter)


@dataclass
class FarmSpec:
    name: str
    region: str
    lat: float
    lon: float
    elev: float
    tmax_base: float
    rh_base: float
    wind_base: float
    rain_prob: float
    seed: int


@dataclass
class FieldSpec:
    code: str
    name: str
    crop: str
    soil: str
    area: float
    method: str
    planting: date
    flow: float | None
    budget: float | None
    trigger: float  # fraction of RAW at which the (simulated) farmer irrigates
    stop_irrigating_days_before: int
    dlat: float
    dlon: float
    battery: bool


FARMS = [
    (
        FarmSpec("Demo Farm Alatau", "Almaty Region, KZ", 43.352, 76.951, 690, 30.5, 44, 2.0, 0.09, 11),
        [
            FieldSpec("F-01", "North Terrace", "maize", "loam", 42.0, "drip",
                      date(2026, 5, 2), 420.0, 5200.0, 0.30, 2, 0.004, -0.006, True),
            FieldSpec("F-02", "River Plot", "potato", "sandy_loam", 18.5, "sprinkler",
                      date(2026, 4, 28), 280.0, 2600.0, 1.0, 0, -0.003, 0.004, True),
            FieldSpec("F-03", "Pivot East", "sugar_beet", "silt_loam", 64.0, "center_pivot",
                      date(2026, 4, 20), 650.0, 9000.0, 0.5, 0, 0.006, 0.011, False),
        ],
    ),
    (
        FarmSpec("Demo Farm Syrdarya", "Turkistan Region, KZ", 42.318, 69.596, 510, 35.0, 31, 2.6, 0.04, 23),
        [
            FieldSpec("F-04", "Canal Block", "cotton", "clay_loam", 55.0, "furrow",
                      date(2026, 4, 25), None, 9500.0, 1.0, 10, 0.005, -0.004, True),
            FieldSpec("F-05", "Greenhouse Row", "tomato", "loam", 12.0, "drip",
                      date(2026, 5, 10), 120.0, 1500.0, 0.30, 0, -0.004, -0.007, True),
        ],
    ),
]

DEPTHS = (10, 30, 60)


def _hourly_weather(spec: FarmSpec, tz: str, start_day: date, n_days: int, now_utc: datetime):
    rng = np.random.default_rng(spec.seed)
    rows = []
    anomaly = 0.0
    wind_anom = 0.0
    for i in range(n_days):
        d = start_day + timedelta(days=i)
        doy = d.timetuple().tm_yday
        seasonal = spec.tmax_base + 3.0 * math.sin((doy - 120) / 365 * 2 * math.pi) - 2.0
        anomaly = 0.7 * anomaly + rng.normal(0, 1.8)
        rain_day = rng.random() < spec.rain_prob
        rain_total = float(rng.gamma(1.3, 6.0)) if rain_day else 0.0
        tmax = seasonal + anomaly - (5.0 if rain_day else 0.0)
        dtr = rng.normal(13.0, 1.5) - (5.0 if rain_day else 0.0)
        tmin = tmax - max(dtr, 4.0)
        kt = float(np.clip(rng.normal(0.71, 0.04), 0.55, 0.78)) if not rain_day else 0.42
        ra = extraterrestrial_radiation(spec.lat, doy)
        rs_mj = kt * ra
        wind_anom = 0.6 * wind_anom + rng.normal(0, 0.35)
        wind_mean = max(0.6, spec.wind_base + wind_anom + (0.8 if rain_day else 0.0))
        prevailing = 300.0 if spec.seed == 11 else 20.0
        rain_hours = sorted(rng.choice(range(13, 23), size=3, replace=False)) if rain_day else []
        # Daylight curve weights (05:30–20:30 local)
        weights = [max(0.0, math.sin(math.pi * (h + 0.5 - 5.5) / 15.0)) for h in range(24)]
        wsum = sum(weights)
        midnight = local_midnight_utc(d, tz)
        for h in range(24):
            ts = midnight + timedelta(hours=h)
            # Temperature: min at 05:00, max at 15:00 (cosine interpolation).
            if 5 <= h <= 15:
                f = (1 - math.cos(math.pi * (h - 5) / 10)) / 2
                temp = tmin + f * (tmax - tmin)
            else:
                hh = h - 15 if h > 15 else h + 9
                f = (1 + math.cos(math.pi * hh / 14)) / 2
                temp = tmin + f * (tmax - tmin)
            temp += rng.normal(0, 0.3)
            rh_base = spec.rh_base + (25 if rain_day else 0)
            rh = rh_base + 22 * (tmax - temp) / max(tmax - tmin, 1) - 11 + rng.normal(0, 2)
            rh = float(np.clip(rh, 8, 99))
            diurnal = 0.6 + 0.8 * max(0.0, math.sin(math.pi * (h - 8) / 12))
            wind = max(0.2, wind_mean * diurnal + rng.normal(0, 0.25))
            wdir = (prevailing + rng.normal(0, 35) + (180 if h < 7 else 0) * 0.3) % 360
            precip = rain_total / 3 if h in rain_hours else 0.0
            rad_wm2 = rs_mj * 1e6 / 3600 * weights[h] / wsum
            if precip > 0:
                rad_wm2 *= 0.3
            rows.append(
                dict(ts=ts, temperature=round(temp, 2), humidity=round(rh, 1),
                     wind_speed=round(wind, 2), wind_direction=round(wdir, 0),
                     precipitation=round(precip, 2), solar_radiation=round(rad_wm2, 1),
                     is_forecast=ts > now_utc)
            )
    return rows


def seed_demo(session: Session) -> None:
    now_utc = clock_now().replace(tzinfo=None)
    tz = "Asia/Almaty"
    anchor_local = to_local(now_utc, tz)
    start_day = anchor_local.date() - timedelta(days=HISTORY_DAYS)
    n_days = HISTORY_DAYS + 1 + FORECAST_DAYS
    rng = np.random.default_rng(7)
    logs: list[ActivityLog] = []

    for farm_spec, field_specs in FARMS:
        farm = Farm(name=farm_spec.name, region=farm_spec.region, latitude=farm_spec.lat,
                    longitude=farm_spec.lon, elevation_m=farm_spec.elev, timezone=tz, is_demo=True)
        session.add(farm)
        session.flush()
        hours = _hourly_weather(farm_spec, tz, start_day, n_days, now_utc)
        session.bulk_insert_mappings(
            WeatherHour, [dict(r, farm_id=farm.id, source="demo") for r in hours]
        )

        class _H:  # lightweight adaptor for aggregate_daily
            def __init__(self, r):
                self.__dict__.update(r)

        hour_objs = [_H(r) for r in hours]
        daily = {d.day: d for d in aggregate_daily(hour_objs, tz, farm_spec.lat, farm_spec.elev)}
        for d in daily.values():
            if d.precipitation >= 2 and not d.is_forecast:
                logs.append(ActivityLog(
                    ts=local_midnight_utc(d.day, tz) + timedelta(hours=23), level="info",
                    category="weather", code="rain_recorded",
                    params={"farm": farm.name, "mm": round(d.precipitation, 1)}))

        for fs in field_specs:
            crop = CROPS[fs.crop]
            soil = SOILS[fs.soil]
            field = Field(farm_id=farm.id, code=fs.code, name=fs.name, crop=fs.crop, soil=fs.soil,
                          area_ha=fs.area, irrigation_method=fs.method, planting_date=fs.planting,
                          flow_rate_m3h=fs.flow, daily_water_budget_m3=fs.budget,
                          latitude=farm_spec.lat + fs.dlat, longitude=farm_spec.lon + fs.dlon)
            session.add(field)
            session.flush()
            _simulate_field(session, field, fs, crop, soil, hours, daily, tz, now_utc, rng, logs)

    session.add(ProviderStatus(provider="weather", last_attempt=now_utc, last_success=now_utc,
                               last_error=None))
    logs.append(ActivityLog(ts=now_utc - timedelta(minutes=12), level="info", category="weather",
                            code="weather_synced", params={"source": "demo"}))
    session.add_all(logs)
    session.commit()


def _simulate_field(session, field, fs, crop, soil, hours, daily, tz, now_utc, rng, logs):
    eff = APPLICATION_EFFICIENCY[fs.method]
    sensors = []
    for depth in DEPTHS:
        s = Sensor(field_id=field.id, code=f"{fs.code}-SM{depth:02d}", depth_cm=depth,
                   battery_pct=float(rng.uniform(55, 98)) if fs.battery else None,
                   signal_dbm=float(rng.uniform(-104, -68)),
                   installed_at=hours[0]["ts"] - timedelta(days=30))
        sensors.append(s)
    session.add_all(sensors)
    session.flush()

    # Engineered device faults so the UI has real gaps to show.
    outages: dict[str, tuple[datetime, datetime]] = {}
    if fs.code == "F-02":
        outages[sensors[1].code] = (now_utc - timedelta(days=12, hours=5), now_utc - timedelta(days=11, hours=-6))
    if fs.code == "F-04":
        outages[sensors[2].code] = (now_utc - timedelta(hours=49), now_utc + timedelta(days=30))
        sensors[2].battery_pct = 6.0
    if fs.code == "F-05":
        outages[sensors[0].code] = (now_utc - timedelta(hours=5, minutes=20), now_utc + timedelta(days=30))
    if fs.code == "F-01":
        sensors[2].battery_pct = 14.0

    dr = 0.25 * total_available_water(soil, crop.root_depth_min_m)
    irrigation_hours: dict[datetime, float] = {}  # hour -> net mm applied
    readings = []
    events = []
    shallow_ema = deep_ema = None
    stop_after = to_local(now_utc, tz).date() - timedelta(days=fs.stop_irrigating_days_before)
    stress_logged = False
    pending_net = 0.0

    for h in hours:
        ts = h["ts"]
        if ts > now_utc:
            break
        local = to_local(ts, tz)
        day = local.date()
        dw = daily[day]
        st = crop_state(crop, fs.planting, day)
        taw = total_available_water(soil, st.root_depth_m)
        etc_day = st.kc * dw.et0
        p = adjusted_depletion_fraction(crop.depletion_fraction, etc_day)
        raw = p * taw
        ks = 1.0 if dr <= raw else max(0.0, (taw - dr) / ((1 - p) * taw))
        if ks < 0.9 and not stress_logged:
            logs.append(ActivityLog(ts=ts, level="warning", category="irrigation", field_id=field.id,
                                    code="stress_detected", params={"field": fs.code, "ks": round(ks, 2)}))
            stress_logged = True
        if ks >= 1:
            stress_logged = False
        rad_frac = h["solar_radiation"] * 3600 / 1e6 / max(dw.solar_mj, 0.1)
        et_h = ks * etc_day * rad_frac
        pe = 0.85 * h["precipitation"] if dw.precipitation >= 2 else 0.0

        # Simulated farmer: night sessions (22:00, at most SESSION_H hours) until the
        # depletion that triggered the cycle has been replaced.
        if local.hour == 21 and day <= stop_after and ts not in irrigation_hours:
            if pending_net <= 0 and dr >= fs.trigger * raw and dw.precipitation < 5:
                pending_net = dr
            if pending_net > 0:
                flow = fs.flow or FURROW_SIM_FLOW
                max_net = flow * SESSION_H * eff / (fs.area * 10)
                net = min(pending_net, max_net)
                pending_net -= net
                volume = net / eff * fs.area * 10
                dur = volume / flow
                dur_h = max(1, math.ceil(dur))
                start = ts + timedelta(hours=1)
                events.append(IrrigationEvent(field_id=field.id, start=start,
                                              end=start + timedelta(hours=dur), volume_m3=round(volume, 1),
                                              source="flow_meter" if fs.flow else "manual_log"))
                for k in range(dur_h):
                    irrigation_hours[start + timedelta(hours=k)] = net / dur_h
                if start + timedelta(hours=dur) <= now_utc:
                    logs.append(ActivityLog(ts=start + timedelta(hours=dur), level="info",
                                            category="irrigation", field_id=field.id,
                                            code="irrigation_completed",
                                            params={"field": fs.code, "volume_m3": round(volume),
                                                    "duration_h": round(dur, 1)}))
        irr = irrigation_hours.get(ts, 0.0)
        dr = min(max(dr + et_h - pe - irr, 0.0), taw)

        theta = soil.theta_fc - dr / (1000 * st.root_depth_m)
        wetting = 1 if (irr > 0 or pe > 0) else 0
        shallow = theta - 0.025 * rad_frac * 10 + 0.03 * wetting
        shallow_ema = shallow if shallow_ema is None else 0.6 * shallow_ema + 0.4 * shallow
        deep_ema = theta + 0.015 if deep_ema is None else 0.97 * deep_ema + 0.03 * (theta + 0.015)
        values = {10: shallow_ema, 30: theta, 60: deep_ema}
        for s in sensors:
            out = outages.get(s.code)
            if out and out[0] <= ts < out[1]:
                continue
            v = values[s.depth_cm] * 100 + rng.normal(0, 0.25)
            v = max(v, soil.theta_wp * 100 - 1)
            readings.append(dict(sensor_id=s.id, ts=ts, value=round(float(v), 2)))

    session.add_all(events)
    session.bulk_insert_mappings(SensorReading, readings)

    for s in sensors:
        out = outages.get(s.code)
        if out:
            if out[1] > now_utc:
                code = "sensor_offline" if now_utc - out[0] > timedelta(hours=24) else "sensor_stale"
                logs.append(ActivityLog(ts=out[0] + timedelta(hours=3 if code == "sensor_stale" else 24),
                                        level="warning" if code == "sensor_stale" else "critical",
                                        category="sensor", field_id=field.id, code=code,
                                        params={"sensor": s.code}))
            else:
                logs.append(ActivityLog(ts=out[1], level="warning", category="sensor",
                                        field_id=field.id, code="sensor_gap",
                                        params={"sensor": s.code,
                                                "hours": round((out[1] - out[0]).total_seconds() / 3600)}))
        if s.battery_pct is not None and s.battery_pct < 20:
            logs.append(ActivityLog(ts=now_utc - timedelta(hours=int(rng.integers(2, 30))),
                                    level="warning", category="sensor", field_id=field.id,
                                    code="battery_low",
                                    params={"sensor": s.code, "pct": round(s.battery_pct)}))
