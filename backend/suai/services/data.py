"""Query helpers and derived field state shared by API routes."""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..agro.crops import CROPS, adjusted_depletion_fraction, crop_state
from ..agro.irrigation import APPLICATION_EFFICIENCY, HourlyConditions, recommend
from ..agro.soils import SOILS
from ..agro.water_balance import depletion_from_moisture, step, total_available_water
from ..clock import now as clock_now
from ..config import get_settings
from ..models import Farm, Field, IrrigationEvent, Sensor, SensorReading, WeatherHour
from .weather import DayWeather, aggregate_daily, local_midnight_utc, to_local


def now_naive() -> datetime:
    return clock_now().replace(tzinfo=None)


def weather_hours(s: Session, farm: Farm, start: datetime, end: datetime) -> list[WeatherHour]:
    return list(
        s.scalars(
            select(WeatherHour)
            .where(WeatherHour.farm_id == farm.id, WeatherHour.ts >= start, WeatherHour.ts < end)
            .order_by(WeatherHour.ts)
        )
    )


def daily_weather(s: Session, farm: Farm, start_day: date, end_day: date) -> list[DayWeather]:
    hours = weather_hours(
        s, farm, local_midnight_utc(start_day, farm.timezone),
        local_midnight_utc(end_day + timedelta(days=1), farm.timezone),
    )
    return aggregate_daily(hours, farm.timezone, farm.latitude, farm.elevation_m)


# ---------------------------------------------------------------- sensors

@dataclass
class SensorState:
    sensor: Sensor
    last_ts: datetime | None
    last_value: float | None
    status: str  # online | stale | offline
    age_h: float | None


def sensor_states(s: Session, sensors: list[Sensor]) -> list[SensorState]:
    if not sensors:
        return []
    ids = [x.id for x in sensors]
    sub = (
        select(SensorReading.sensor_id, func.max(SensorReading.ts).label("ts"))
        .where(SensorReading.sensor_id.in_(ids), SensorReading.ts <= now_naive())
        .group_by(SensorReading.sensor_id)
        .subquery()
    )
    rows = s.execute(
        select(SensorReading.sensor_id, SensorReading.ts, SensorReading.value).join(
            sub, (SensorReading.sensor_id == sub.c.sensor_id) & (SensorReading.ts == sub.c.ts)
        )
    ).all()
    latest = {r[0]: (r[1], r[2]) for r in rows}
    cfg = get_settings()
    now = now_naive()
    out = []
    for x in sensors:
        ts, val = latest.get(x.id, (None, None))
        if ts is None:
            out.append(SensorState(x, None, None, "offline", None))
            continue
        age = (now - ts).total_seconds() / 3600
        status = "online" if age <= cfg.stale_after_h else "stale" if age <= cfg.offline_after_h else "offline"
        out.append(SensorState(x, ts, val, status, age))
    return out


def readings(s: Session, sensor_ids: list[int], start: datetime, end: datetime):
    return s.execute(
        select(SensorReading.sensor_id, SensorReading.ts, SensorReading.value)
        .where(SensorReading.sensor_id.in_(sensor_ids), SensorReading.ts >= start, SensorReading.ts < end)
        .order_by(SensorReading.ts)
    ).all()


def root_zone_theta(states: list[SensorState], root_depth_m: float) -> tuple[float | None, list[str]]:
    """Mean volumetric water content (m³/m³) of fresh sensors inside the root zone."""
    used = [
        st for st in states
        if st.status == "online" and st.last_value is not None
        and st.sensor.depth_cm <= max(root_depth_m * 100, 10)
    ]
    if not used:
        return None, []
    return sum(st.last_value for st in used) / len(used) / 100, [st.sensor.code for st in used]


# ---------------------------------------------------------------- water balance

@dataclass
class BalanceDay:
    day: date
    is_forecast: bool
    et0: float
    kc: float
    etc: float
    etc_adj: float
    ks: float
    precipitation: float
    effective_rain: float
    irrigation_mm: float
    depletion: float
    taw: float
    raw: float
    p: float
    root_depth_m: float
    stage: str
    theta_sensor: float | None  # daily mean root-zone VWC, %


def irrigation_events(s: Session, field: Field, start: datetime, end: datetime) -> list[IrrigationEvent]:
    return list(
        s.scalars(
            select(IrrigationEvent)
            .where(IrrigationEvent.field_id == field.id, IrrigationEvent.start < end,
                   IrrigationEvent.end > start)
            .order_by(IrrigationEvent.start)
        )
    )


def field_balance(s: Session, field: Field, days_back: int = 56, days_ahead: int = 7) -> list[BalanceDay]:
    farm = field.farm
    crop = CROPS[field.crop]
    soil = SOILS[field.soil]
    today = to_local(now_naive(), farm.timezone).date()
    start_day = today - timedelta(days=days_back)
    weather = daily_weather(s, farm, start_day, today + timedelta(days=days_ahead))
    if not weather:
        return []
    start_utc = local_midnight_utc(start_day, farm.timezone)
    end_utc = local_midnight_utc(today + timedelta(days=days_ahead + 1), farm.timezone)

    eff = APPLICATION_EFFICIENCY.get(field.irrigation_method, 0.7)
    irr_by_day: dict[date, float] = defaultdict(float)
    for ev in irrigation_events(s, field, start_utc, end_utc):
        irr_by_day[to_local(ev.start, farm.timezone).date()] += ev.volume_m3 * eff / (field.area_ha * 10)

    # Daily mean root-zone sensor VWC
    sensor_ids = [x.id for x in field.sensors]
    theta_by_day: dict[date, list[float]] = defaultdict(list)
    by_day_depth: dict[tuple[date, int], list[float]] = defaultdict(list)
    depth_of = {x.id: x.depth_cm for x in field.sensors}
    for sid, ts, val in readings(s, sensor_ids, start_utc, end_utc):
        by_day_depth[(to_local(ts, farm.timezone).date(), depth_of[sid])].append(val)

    out: list[BalanceDay] = []
    dr: float | None = None
    for w in weather:
        st = crop_state(crop, field.planting_date, w.day)
        for (d, depth), vals in by_day_depth.items():
            if d == w.day and depth <= max(st.root_depth_m * 100, 10):
                theta_by_day[d].append(sum(vals) / len(vals))
        theta = (sum(theta_by_day[w.day]) / len(theta_by_day[w.day])) if theta_by_day[w.day] else None
        if dr is None:
            # Initial condition: sensor-derived depletion on the first day, else 30 % of TAW.
            taw0 = total_available_water(soil, st.root_depth_m)
            dr = depletion_from_moisture(theta / 100, soil, st.root_depth_m) if theta else 0.3 * taw0
        b = step(depletion_prev=dr, et0=w.et0, kc=st.kc, precip_mm=w.precipitation,
                 irrigation_mm=irr_by_day.get(w.day, 0.0), soil=soil,
                 root_depth_m=st.root_depth_m, p_table=crop.depletion_fraction)
        dr = b.depletion_end
        out.append(BalanceDay(
            day=w.day, is_forecast=w.day > today, et0=w.et0, kc=st.kc, etc=b.etc, etc_adj=b.etc_adj,
            ks=b.ks, precipitation=w.precipitation, effective_rain=b.effective_rain,
            irrigation_mm=b.irrigation, depletion=b.depletion_end, taw=b.taw, raw=b.raw, p=b.p,
            root_depth_m=st.root_depth_m, stage=st.stage, theta_sensor=theta,
        ))
    return out


# ---------------------------------------------------------------- current state

@dataclass
class FieldState:
    field: Field
    stage: str
    days_after_planting: int
    kc: float
    root_depth_m: float
    taw: float
    raw: float
    p: float
    depletion_model: float
    depletion_sensor: float | None
    depletion: float
    depletion_source: str  # sensor | model
    theta_now: float | None  # m³/m³
    theta_fc: float
    theta_wp: float
    theta_refill: float
    ks: float
    sensors: list[SensorState]
    sensors_used: list[str]
    status: str  # optimal | attention | critical
    status_reasons: list[str]
    moisture_status: str  # dry | optimal | excessive | unknown


def field_state(s: Session, field: Field, balance: list[BalanceDay] | None = None) -> FieldState:
    farm = field.farm
    crop = CROPS[field.crop]
    soil = SOILS[field.soil]
    today = to_local(now_naive(), farm.timezone).date()
    balance = balance if balance is not None else field_balance(s, field, days_back=21, days_ahead=0)
    today_row = next((b for b in balance if b.day == today), balance[-1] if balance else None)
    st = crop_state(crop, field.planting_date, today)
    taw = total_available_water(soil, st.root_depth_m)
    etc = st.kc * (today_row.et0 if today_row else 5.0)
    p = adjusted_depletion_fraction(crop.depletion_fraction, etc)
    raw = p * taw
    states = sensor_states(s, list(field.sensors))
    theta, used = root_zone_theta(states, st.root_depth_m)
    dr_model = today_row.depletion if today_row else 0.0
    dr_sensor = depletion_from_moisture(theta, soil, st.root_depth_m) if theta is not None else None
    dr = dr_sensor if dr_sensor is not None else dr_model
    ks = 1.0 if dr <= raw else max(0.0, (taw - dr) / ((1 - p) * taw))
    theta_refill = soil.theta_fc - raw / (1000 * st.root_depth_m)

    reasons = []
    status = "optimal"
    if ks < 0.85:
        status, reasons = "critical", ["water_stress"]
    elif dr >= raw:
        status = "attention"
        reasons.append("depletion_above_raw")
    elif dr >= 0.8 * raw:
        status = "attention"
        reasons.append("approaching_raw")
    if any(x.status != "online" for x in states):
        reasons.append("sensor_issue")
        if status == "optimal":
            status = "attention"
    if theta is None:
        moisture_status = "unknown"
    elif theta > soil.theta_fc + 0.02:
        moisture_status = "excessive"
    elif theta < theta_refill:
        moisture_status = "dry"
    else:
        moisture_status = "optimal"
    return FieldState(
        field=field, stage=st.stage, days_after_planting=st.days_after_planting, kc=st.kc,
        root_depth_m=st.root_depth_m, taw=taw, raw=raw, p=p, depletion_model=dr_model,
        depletion_sensor=dr_sensor, depletion=dr, depletion_source="sensor" if dr_sensor is not None else "model",
        theta_now=theta, theta_fc=soil.theta_fc, theta_wp=soil.theta_wp, theta_refill=theta_refill,
        ks=ks, sensors=states, sensors_used=used, status=status, status_reasons=reasons,
        moisture_status=moisture_status,
    )


def field_recommendation(s: Session, field: Field):
    farm = field.farm
    now = now_naive()
    balance = field_balance(s, field, days_back=21, days_ahead=2)
    state = field_state(s, field, [b for b in balance if not b.is_forecast])
    hours = weather_hours(s, farm, now, now + timedelta(hours=36))
    next24 = [h for h in hours if h.ts < now + timedelta(hours=24)]
    today = to_local(now, farm.timezone).date()
    tomorrow = next((b for b in balance if b.day == today + timedelta(days=1)), None)
    etc_next = tomorrow.etc if tomorrow else state.kc * 5.0
    rain_next = sum(h.precipitation for h in next24)
    rec = recommend(
        depletion_mm=state.depletion, raw_mm=state.raw, taw_mm=state.taw,
        etc_next_24h_mm=etc_next, rain_next_24h_mm=rain_next, area_ha=field.area_ha,
        method=field.irrigation_method, flow_rate_m3h=field.flow_rate_m3h,
        hourly_forecast=[HourlyConditions(i, h.wind_speed, h.solar_radiation, h.precipitation)
                         for i, h in enumerate(hours)],
    )
    if state.depletion_source == "model":
        rec.warnings.append("no_fresh_sensor_data")
    if any(x.status != "online" for x in state.sensors):
        rec.warnings.append("sensor_issue")
    if not tomorrow:
        rec.warnings.append("missing_forecast")
    window = None
    if rec.window_start_offset_h is not None and hours:
        ws = hours[min(rec.window_start_offset_h, len(hours) - 1)].ts
        window = (ws, ws + timedelta(hours=rec.window_length_h or 1))
    return rec, state, etc_next, rain_next, window
