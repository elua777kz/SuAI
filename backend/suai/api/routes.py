from __future__ import annotations

import hmac
from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from .. import __version__
from ..agro.crops import CROPS
from ..agro.irrigation import APPLICATION_EFFICIENCY
from ..config import get_settings
from ..db import get_session
from ..ml.et0_forecaster import forecast_et0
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
from ..services import data as svc
from ..services.weather import local_midnight_utc, to_local
from . import schemas as S

router = APIRouter(prefix="/api/v1")
DB = Annotated[Session, Depends(get_session)]


# ------------------------------------------------------------------ helpers

def _farm(s: Session, farm_id: int) -> Farm:
    farm = s.get(Farm, farm_id)
    if not farm:
        raise HTTPException(404, "Farm not found")
    return farm


def _field(s: Session, field_id: int) -> Field:
    field = s.get(Field, field_id)
    if not field:
        raise HTTPException(404, "Field not found")
    return field


def _farm_out(f: Farm) -> S.FarmOut:
    return S.FarmOut(id=f.id, name=f.name, region=f.region, latitude=f.latitude,
                     longitude=f.longitude, elevation_m=f.elevation_m, timezone=f.timezone,
                     is_demo=f.is_demo, field_count=len(f.fields),
                     total_area_ha=round(sum(x.area_ha for x in f.fields), 1))


def _sensor_out(st: svc.SensorState) -> S.SensorOut:
    x = st.sensor
    return S.SensorOut(id=x.id, code=x.code, field_id=x.field_id, field_code=x.field.code,
                       kind=x.kind, depth_cm=x.depth_cm, status=st.status,
                       last_reading_at=st.last_ts, last_value=st.last_value,
                       age_h=None if st.age_h is None else round(st.age_h, 2),
                       battery_pct=None if x.battery_pct is None else round(x.battery_pct),
                       signal_dbm=None if x.signal_dbm is None else round(x.signal_dbm),
                       )


def _summary_kwargs(st: svc.FieldState) -> dict:
    f = st.field
    return dict(
        id=f.id, farm_id=f.farm_id, code=f.code, name=f.name, crop=f.crop, soil=f.soil,
        area_ha=f.area_ha, irrigation_method=f.irrigation_method, planting_date=f.planting_date,
        flow_rate_m3h=f.flow_rate_m3h, daily_water_budget_m3=f.daily_water_budget_m3,
        latitude=f.latitude, longitude=f.longitude, stage=st.stage,
        days_after_planting=st.days_after_planting, status=st.status,
        status_reasons=st.status_reasons, moisture_status=st.moisture_status,
        theta_now=None if st.theta_now is None else round(st.theta_now * 100, 2),
        depletion_mm=round(st.depletion, 1), depletion_source=st.depletion_source,
        raw_mm=round(st.raw, 1), taw_mm=round(st.taw, 1), ks=round(st.ks, 3),
    )


def _rec_out(field: Field, rec, state, etc_next, rain_next, window) -> S.RecommendationOut:
    return S.RecommendationOut(
        field_id=field.id, generated_at=svc.now_naive(), action=rec.action,
        net_depth_mm=rec.net_depth_mm, gross_depth_mm=rec.gross_depth_mm, volume_m3=rec.volume_m3,
        duration_h=rec.duration_h, window_start=window[0] if window else None,
        window_end=window[1] if window else None, application_efficiency=rec.application_efficiency,
        depletion_mm=round(state.depletion, 1), depletion_source=state.depletion_source,
        raw_mm=round(state.raw, 1), taw_mm=round(state.taw, 1),
        etc_next_24h_mm=round(etc_next, 2), rain_next_24h_mm=round(rain_next, 1),
        crop_kc=round(state.kc, 3), reasons=rec.reasons, warnings=sorted(set(rec.warnings)),
    )


def _volume_by_day(s: Session, field: Field, start_day: date, end_day: date) -> dict[date, float]:
    tz = field.farm.timezone
    out: dict[date, float] = defaultdict(float)
    now = svc.now_naive()
    evs = svc.irrigation_events(s, field, local_midnight_utc(start_day, tz),
                                local_midnight_utc(end_day + timedelta(days=1), tz))
    for ev in evs:
        for hour_ts, vol in _spread_event(ev):
            if hour_ts >= now:  # only water that has actually been applied
                continue
            d = to_local(hour_ts, tz).date()
            if start_day <= d <= end_day:
                out[d] += vol
    return out


def _spread_event(ev: IrrigationEvent):
    """Split an event's volume over the clock hours it covers (proportional to overlap)."""
    total_s = max((ev.end - ev.start).total_seconds(), 1)
    t = ev.start.replace(minute=0, second=0, microsecond=0)
    while t < ev.end:
        nxt = t + timedelta(hours=1)
        overlap = (min(nxt, ev.end) - max(t, ev.start)).total_seconds()
        if overlap > 0:
            yield t, ev.volume_m3 * overlap / total_s
        t = nxt


# ------------------------------------------------------------------ system

@router.get("/meta",
    summary="Application version, mode and demo-data notice",
    response_model=S.Meta, tags=["system"])
def meta():
    cfg = get_settings()
    notice = (
        "Demonstration dataset: synthetic weather, sensors and irrigation for two fictional farms. "
        "Clock frozen at the scenario time." if cfg.mode == "demo" else None
    )
    return S.Meta(version=__version__, mode=cfg.mode, now=svc.now_naive(), data_notice=notice)


@router.get("/health",
    summary="Status of API, database, weather provider and sensor ingest",
    response_model=S.Health, tags=["system"])
def health(s: DB):
    cfg = get_settings()
    checked = svc.now_naive()
    comps: list[S.ComponentHealth] = [S.ComponentHealth(name="api", status="ok", checked_at=checked)]
    try:
        s.execute(text("SELECT 1"))
        comps.append(S.ComponentHealth(name="database", status="ok", checked_at=checked))
    except Exception as e:  # pragma: no cover - exercised only when DB is broken
        comps.append(S.ComponentHealth(name="database", status="down", detail=str(e)[:200]))
    ps = s.scalar(select(ProviderStatus).where(ProviderStatus.provider == "weather"))
    if ps is None:
        comps.append(S.ComponentHealth(name="weather_provider", status="unknown",
                                       detail="never synchronised"))
    elif ps.last_error and (ps.last_success is None or ps.last_attempt > ps.last_success):
        comps.append(S.ComponentHealth(name="weather_provider", status="down",
                                       detail=ps.last_error[:200], checked_at=ps.last_attempt))
    else:
        comps.append(S.ComponentHealth(
            name="weather_provider", status="ok", checked_at=ps.last_success,
            detail="demo generator" if cfg.mode == "demo" else "open-meteo"))
    latest = s.scalar(select(func.max(SensorReading.ts)).where(SensorReading.ts <= checked))
    if latest is None:
        comps.append(S.ComponentHealth(name="sensor_ingest", status="unknown", detail="no readings"))
    else:
        age = (checked - latest).total_seconds() / 3600
        comps.append(S.ComponentHealth(
            name="sensor_ingest", status="ok" if age <= cfg.stale_after_h else "degraded",
            detail=f"latest reading {age:.1f} h ago", checked_at=latest))
    worst = "ok"
    if any(c.status == "down" and c.name in ("api", "database") for c in comps):
        worst = "down"
    elif any(c.status in ("down", "degraded") for c in comps):
        worst = "degraded"
    return S.Health(status=worst, version=__version__, mode=cfg.mode, components=comps,
                    latest_sensor_reading=latest,
                    latest_weather_sync=ps.last_success if ps else None)


# ------------------------------------------------------------------ farms & fields

@router.get("/farms",
    summary="List farms",
    response_model=list[S.FarmOut], tags=["farms"])
def list_farms(s: DB):
    return [_farm_out(f) for f in s.scalars(select(Farm).order_by(Farm.id))]


@router.get("/farms/{farm_id}",
    summary="Get one farm",
    response_model=S.FarmOut, tags=["farms"])
def get_farm(farm_id: int, s: DB):
    return _farm_out(_farm(s, farm_id))


@router.get("/fields",
    summary="List fields with current status and depletion",
    response_model=list[S.FieldSummary], tags=["fields"])
def list_fields(s: DB, farm_id: int | None = None):
    q = select(Field).order_by(Field.code)
    if farm_id is not None:
        q = q.where(Field.farm_id == farm_id)
    return [S.FieldSummary(**_summary_kwargs(svc.field_state(s, f))) for f in s.scalars(q)]


@router.get("/fields/{field_id}",
    summary="Field detail: crop stage, soil, root zone, sensors",
    response_model=S.FieldDetail, tags=["fields"])
def get_field(field_id: int, s: DB):
    f = _field(s, field_id)
    st = svc.field_state(s, f)
    return S.FieldDetail(
        **_summary_kwargs(st), farm_name=f.farm.name, kc=round(st.kc, 3),
        root_depth_m=round(st.root_depth_m, 2), p=round(st.p, 3),
        theta_fc=st.theta_fc * 100, theta_wp=st.theta_wp * 100,
        theta_refill=round(st.theta_refill * 100, 2),
        depletion_model_mm=round(st.depletion_model, 1),
        depletion_sensor_mm=None if st.depletion_sensor is None else round(st.depletion_sensor, 1),
        sensors_used=st.sensors_used, sensors=[_sensor_out(x) for x in st.sensors],
    )


@router.get("/fields/{field_id}/moisture",
    summary="Hourly soil moisture by sensor depth",
    response_model=S.MoistureOut, tags=["fields"])
def field_moisture(field_id: int, s: DB, hours: Annotated[int, Query(ge=6, le=24 * 60)] = 168):
    f = _field(s, field_id)
    st = svc.field_state(s, f)
    end = svc.now_naive().replace(minute=0, second=0, microsecond=0) + timedelta(hours=1)
    start = end - timedelta(hours=hours)
    rows = svc.readings(s, [x.id for x in f.sensors], start, end)
    by_sensor: dict[int, dict[datetime, float]] = defaultdict(dict)
    for sid, ts, val in rows:
        by_sensor[sid][ts.replace(minute=0, second=0, microsecond=0)] = val
    grid = [start + timedelta(hours=i) for i in range(hours)]
    series = []
    status_of = {x.sensor.id: x.status for x in st.sensors}
    rz_depth = max(st.root_depth_m * 100, 10)
    for x in f.sensors:
        series.append(S.MoistureSeries(
            sensor_code=x.code, depth_cm=x.depth_cm, status=status_of[x.id],
            points=[S.MoisturePoint(ts=t, value=by_sensor[x.id].get(t)) for t in grid]))
    rz = []
    for t in grid:
        vals = [by_sensor[x.id][t] for x in f.sensors if x.depth_cm <= rz_depth and t in by_sensor[x.id]]
        rz.append(S.MoisturePoint(ts=t, value=round(sum(vals) / len(vals), 2) if vals else None))
    present = [p.value for p in rz if p.value is not None]
    last = next(((p.ts, p.value) for p in reversed(rz) if p.value is not None), (None, None))
    return S.MoistureOut(
        field_id=f.id, start=start, end=end, target_min=round(st.theta_refill * 100, 2),
        target_max=st.theta_fc * 100, field_capacity=st.theta_fc * 100,
        wilting_point=st.theta_wp * 100, series=series, root_zone=rz,
        min=min(present) if present else None, max=max(present) if present else None,
        last=last[1], last_at=last[0])


@router.get("/fields/{field_id}/water-balance",
    summary="Daily FAO-56 root-zone water balance and forecast",
    response_model=S.WaterBalanceOut, tags=["fields"])
def field_water_balance(field_id: int, s: DB, days: Annotated[int, Query(ge=3, le=56)] = 30,
                        ahead: Annotated[int, Query(ge=0, le=7)] = 7):
    f = _field(s, field_id)
    rows = svc.field_balance(s, f, days_back=days, days_ahead=ahead)
    return S.WaterBalanceOut(field_id=f.id, days=[S.BalanceDayOut(
        date=b.day, is_forecast=b.is_forecast, et0=round(b.et0, 2), kc=round(b.kc, 3),
        etc=round(b.etc, 2), etc_adj=round(b.etc_adj, 2), ks=round(b.ks, 3),
        precipitation=round(b.precipitation, 1), effective_rain=round(b.effective_rain, 1),
        irrigation_mm=round(b.irrigation_mm, 1), depletion=round(b.depletion, 1),
        taw=round(b.taw, 1), raw=round(b.raw, 1), root_depth_m=round(b.root_depth_m, 2),
        stage=b.stage, theta_sensor=None if b.theta_sensor is None else round(b.theta_sensor, 2),
    ) for b in rows])


@router.get("/fields/{field_id}/recommendation",
    summary="Deterministic irrigation recommendation",
    response_model=S.RecommendationOut,
            tags=["irrigation"])
def field_recommendation(field_id: int, s: DB):
    f = _field(s, field_id)
    return _rec_out(f, *svc.field_recommendation(s, f))


# ------------------------------------------------------------------ irrigation

@router.get("/irrigation/heatmap",
    summary="Hourly irrigation activity matrix with rain and gaps",
    response_model=S.HeatmapOut, tags=["irrigation"])
def irrigation_heatmap(s: DB, farm_id: int, field_id: int | None = None,
                       days: Annotated[int, Query(ge=1, le=56)] = 14):
    farm = _farm(s, farm_id)
    fields = [f for f in farm.fields if field_id is None or f.id == field_id]
    if field_id is not None and not fields:
        raise HTTPException(404, "Field not found on this farm")
    tz = farm.timezone
    now = svc.now_naive()
    today = to_local(now, tz).date()
    start_day = today - timedelta(days=days - 1)
    start = local_midnight_utc(start_day, tz)
    end = local_midnight_utc(today + timedelta(days=1), tz)
    vol: dict[tuple[date, int], float] = defaultdict(float)
    ev_count: dict[date, int] = defaultdict(int)
    for f in fields:
        for ev in svc.irrigation_events(s, f, start, end):
            ev_count[to_local(ev.start, tz).date()] += 1
            for t, v in _spread_event(ev):
                lt = to_local(t, tz)
                vol[(lt.date(), lt.hour)] += v
    rain: dict[tuple[date, int], float] = defaultdict(float)
    for h in svc.weather_hours(s, farm, start, end):
        lt = to_local(h.ts, tz)
        rain[(lt.date(), lt.hour)] += h.precipitation
    # Sensor coverage: hour is a gap when *no* sensor of the selected fields reported.
    sensor_ids = [x.id for f in fields for x in f.sensors]
    covered: set[tuple[date, int]] = set()
    for _, ts, _ in svc.readings(s, sensor_ids, start, end):
        lt = to_local(ts, tz)
        covered.add((lt.date(), lt.hour))
    per_sensor_gap: dict[tuple[date, int], bool] = {}
    if sensor_ids:
        counts: dict[tuple[date, int], int] = defaultdict(int)
        for _, ts, _ in svc.readings(s, sensor_ids, start, end):
            lt = to_local(ts, tz)
            counts[(lt.date(), lt.hour)] += 1
        per_sensor_gap = {k: c < len(sensor_ids) for k, c in counts.items()}
    out_days = []
    max_v = 0.0
    for i in range(days):
        d = start_day + timedelta(days=i)
        cells = []
        for hr in range(24):
            hour_utc = local_midnight_utc(d, tz) + timedelta(hours=hr)
            future = hour_utc > now
            v = None if future else round(vol.get((d, hr), 0.0), 1)
            if v:
                max_v = max(max_v, v)
            gap = (not future) and ((d, hr) not in covered or per_sensor_gap.get((d, hr), False))
            cells.append(S.HeatmapCell(hour=hr, volume_m3=v, rain_mm=round(rain.get((d, hr), 0.0), 1),
                                       sensor_gap=gap))
        out_days.append(S.HeatmapDay(date=d, cells=cells,
                                     total_m3=round(sum(c.volume_m3 or 0 for c in cells), 1),
                                     event_count=ev_count.get(d, 0)))
    return S.HeatmapOut(field_id=field_id, days=out_days, max_volume_m3=round(max_v, 1), timezone=tz)


@router.get("/irrigation/events",
    summary="Irrigation events",
    response_model=list[S.IrrigationEventOut], tags=["irrigation"])
def irrigation_event_list(s: DB, farm_id: int | None = None, field_id: int | None = None,
                          days: Annotated[int, Query(ge=1, le=56)] = 14):
    now = svc.now_naive()
    q = select(IrrigationEvent).join(Field).where(IrrigationEvent.start >= now - timedelta(days=days),
                                                  IrrigationEvent.start <= now)
    if farm_id is not None:
        q = q.where(Field.farm_id == farm_id)
    if field_id is not None:
        q = q.where(IrrigationEvent.field_id == field_id)
    evs = s.scalars(q.order_by(IrrigationEvent.start.desc())).all()
    codes = {f.id: f.code for f in s.scalars(select(Field))}
    return [S.IrrigationEventOut(id=e.id, field_id=e.field_id, field_code=codes[e.field_id],
                                 start=e.start, end=e.end, volume_m3=e.volume_m3,
                                 duration_h=round((e.end - e.start).total_seconds() / 3600, 2),
                                 source=e.source) for e in evs]


# ------------------------------------------------------------------ analytics

@router.get("/analytics/water",
    summary="Applied water by day and field versus budget",
    response_model=S.WaterAnalyticsOut, tags=["analytics"])
def water_analytics(s: DB, farm_id: int, days: Annotated[int, Query(ge=1, le=28)] = 14):
    farm = _farm(s, farm_id)
    today = to_local(svc.now_naive(), farm.timezone).date()
    start = today - timedelta(days=days - 1)
    prev_start = start - timedelta(days=days)
    out = []
    for f in farm.fields:
        cur = _volume_by_day(s, f, start, today)
        prev = _volume_by_day(s, f, prev_start, start - timedelta(days=1))
        dl = [S.UsageDay(date=start + timedelta(days=i),
                         volume_m3=round(cur.get(start + timedelta(days=i), 0.0), 1))
              for i in range(days)]
        out.append(S.FieldUsage(field_id=f.id, field_code=f.code, days=dl,
                                total_m3=round(sum(cur.values()), 1),
                                previous_total_m3=round(sum(prev.values()), 1),
                                daily_budget_m3=f.daily_water_budget_m3))
    return S.WaterAnalyticsOut(start=start, end=today, fields=out,
                               total_m3=round(sum(x.total_m3 for x in out), 1),
                               previous_total_m3=round(sum(x.previous_total_m3 for x in out), 1))


def require_ingest_key(x_api_key: Annotated[str | None, Header()] = None) -> None:
    """Authenticate sensor ingestion before the request body is validated."""
    key = get_settings().ingest_key
    if not key:
        raise HTTPException(503, "Ingestion disabled: SUAI_INGEST_KEY is not configured")
    if not x_api_key or not hmac.compare_digest(x_api_key.encode(), key.encode()):
        raise HTTPException(401, "Invalid API key")


# ------------------------------------------------------------------ weather

@router.get("/weather",
    summary="Hourly and daily weather with ET₀",
    response_model=S.WeatherOut, tags=["weather"])
def weather(s: DB, farm_id: int, hours_back: Annotated[int, Query(ge=0, le=24 * 56)] = 48,
            hours_ahead: Annotated[int, Query(ge=0, le=24 * 7)] = 72,
            days_back: Annotated[int, Query(ge=1, le=56)] = 14):
    farm = _farm(s, farm_id)
    now = svc.now_naive()
    hrs = svc.weather_hours(s, farm, now - timedelta(hours=hours_back), now + timedelta(hours=hours_ahead))
    today = to_local(now, farm.timezone).date()
    days = svc.daily_weather(s, farm, today - timedelta(days=days_back), today + timedelta(days=7))
    ps = s.scalar(select(ProviderStatus).where(ProviderStatus.provider == "weather"))
    # Source of the farm's stored weather, independent of the requested window.
    source = s.scalar(select(WeatherHour.source).where(WeatherHour.farm_id == farm.id)
                      .order_by(WeatherHour.ts.desc()).limit(1)) or "none"
    return S.WeatherOut(
        farm_id=farm.id, source=source,
        attribution="Weather data by Open-Meteo.com (CC BY 4.0)" if source == "open-meteo" else None,
        last_sync=ps.last_success if ps else None,
        hours=[S.WeatherHourOut(ts=h.ts, temperature=h.temperature, humidity=h.humidity,
                                wind_speed=h.wind_speed, wind_direction=h.wind_direction,
                                precipitation=h.precipitation, solar_radiation=h.solar_radiation,
                                is_forecast=h.is_forecast) for h in hrs],
        days=[S.WeatherDayOut(date=d.day, t_max=round(d.t_max, 1), t_min=round(d.t_min, 1),
                              rh_mean=round(d.rh_mean, 1), wind_2m=round(d.wind_2m, 2),
                              solar_mj=round(d.solar_mj, 2), precipitation=round(d.precipitation, 1),
                              et0=round(d.et0, 2), is_forecast=d.is_forecast, complete=d.complete)
              for d in days])


@router.post("/weather/sync",
    summary="Pull weather from Open-Meteo (live mode only, X-API-Key)",
    response_model=S.ComponentHealth, tags=["weather"])
def weather_sync(s: DB, farm_id: int, _: Annotated[None, Depends(require_ingest_key)]):
    """Pull hourly weather from Open-Meteo (live mode only). Requires `X-API-Key`."""
    from ..models import WeatherHour
    from ..weather.open_meteo import fetch_hourly

    cfg = get_settings()
    if cfg.mode == "demo":
        raise HTTPException(409, "Weather sync is disabled in demo mode")
    farm = _farm(s, farm_id)
    now = svc.now_naive()
    ps = s.scalar(select(ProviderStatus).where(ProviderStatus.provider == "weather"))
    if ps is None:
        ps = ProviderStatus(provider="weather")
        s.add(ps)
    ps.last_attempt = now
    try:
        rows = fetch_hourly(cfg.weather_provider_url, farm.latitude, farm.longitude)
    except Exception as e:
        ps.last_error = f"{type(e).__name__}: {e}"[:500]
        s.commit()
        return S.ComponentHealth(name="weather_provider", status="down", detail=ps.last_error,
                                 checked_at=now)
    existing = {}
    if rows:
        span = svc.weather_hours(s, farm, rows[0]["ts"], rows[-1]["ts"] + timedelta(hours=1))
        existing = {w.ts: w for w in span}
    for r in rows:
        w = existing.get(r["ts"]) or WeatherHour(farm_id=farm.id, ts=r["ts"])
        for k, v in r.items():
            setattr(w, k, v)
        w.source = "open-meteo"
        w.is_forecast = r["ts"] > now
        s.add(w)
    ps.last_success, ps.last_error = now, None
    s.add(ActivityLog(ts=now, level="info", category="weather", code="weather_synced",
                      params={"source": "open-meteo", "hours": len(rows)}))
    s.commit()
    return S.ComponentHealth(name="weather_provider", status="ok", checked_at=now,
                             detail=f"{len(rows)} hours")


# ------------------------------------------------------------------ sensors

@router.get("/sensors",
    summary="Sensors with freshness, battery and signal",
    response_model=list[S.SensorOut], tags=["sensors"])
def list_sensors(s: DB, farm_id: int | None = None):
    q = select(Sensor).join(Field).order_by(Sensor.code)
    if farm_id is not None:
        q = q.where(Field.farm_id == farm_id)
    return [_sensor_out(x) for x in svc.sensor_states(s, list(s.scalars(q)))]


@router.post("/sensors/{code}/readings",
    summary="Ingest soil-moisture readings (X-API-Key)",
    response_model=S.IngestResult, tags=["sensors"],
             status_code=201)
def ingest_readings(code: str, body: S.ReadingsIn, s: DB, _: Annotated[None, Depends(require_ingest_key)]):
    """Ingest soil-moisture readings. Requires the `X-API-Key` header
    (configured with SUAI_INGEST_KEY). Disabled when no key is configured."""
    sensor = s.scalar(select(Sensor).where(Sensor.code == code))
    if not sensor:
        raise HTTPException(404, "Sensor not found")
    latest_allowed = svc.now_naive() + timedelta(minutes=10)  # tolerate small clock skew
    rows = []
    for r in body.readings:
        ts = r.ts.astimezone(UTC).replace(tzinfo=None) if r.ts.tzinfo else r.ts
        if ts > latest_allowed:
            raise HTTPException(422, f"Reading timestamp {r.ts.isoformat()} is in the future")
        rows.append((ts, r))
    for ts, r in rows:
        s.add(SensorReading(sensor_id=sensor.id, ts=ts, value=r.vwc_pct))
    # Device health comes from the newest reading that reports it.
    newest = max(rows, key=lambda x: x[0])[1]
    if newest.battery_pct is not None:
        sensor.battery_pct = newest.battery_pct
    if newest.signal_dbm is not None:
        sensor.signal_dbm = newest.signal_dbm
    s.commit()
    return S.IngestResult(accepted=len(rows))


# ------------------------------------------------------------------ AI

LIMITATIONS = [
    "ml_trained_on_short_history",
    "ml_predicts_et0_not_soil_water",
    "kc_values_are_fao_standard_not_calibrated",
    "effective_rain_simplified",
    "runoff_and_capillary_rise_neglected",
]


@router.get("/ai/fields/{field_id}/analysis",
    summary="Decision support: FAO-56 vs experimental ML forecast",
    response_model=S.AiAnalysisOut, tags=["ai"])
def ai_analysis(field_id: int, s: DB):
    f = _field(s, field_id)
    farm = f.farm
    today = to_local(svc.now_naive(), farm.timezone).date()
    history = svc.daily_weather(s, farm, today - timedelta(days=56), today + timedelta(days=7))
    res = forecast_et0(history)
    phys = {d.day: d.et0 for d in history if d.is_forecast or d.day >= today}
    from ..agro.crops import crop_state

    crop = CROPS[f.crop]
    eff = APPLICATION_EFFICIENCY.get(f.irrigation_method, 0.7)
    preds = []
    ml = {d: (v, i) for d, v, i in res.predictions}
    for k in range(0, 4):
        d = today + timedelta(days=k)
        kc = crop_state(crop, f.planting_date, d).kc
        v, iv = ml.get(d, (None, None))
        p = phys.get(d)
        preds.append(S.PredictionPoint(
            date=d, et0_ml=v, et0_ml_interval95=iv, et0_physical=None if p is None else round(p, 3),
            etc_ml_mm=None if v is None else round(v * kc, 2),
            demand_ml_m3=None if v is None else round(v * kc / eff * f.area_ha * 10),
            demand_physical_m3=None if p is None else round(p * kc / eff * f.area_ha * 10)))
    st = svc.field_state(s, f)
    complete_days = sum(1 for d in history if d.complete and not d.is_forecast)
    online = sum(1 for x in st.sensors if x.status == "online")
    rec, *_ = svc.field_recommendation(s, f)
    explanation = [f"action:{rec.action}", *[f"reason:{r}" for r in rec.reasons],
                   f"depletion_source:{st.depletion_source}"]
    if st.depletion_sensor is not None:
        diff = st.depletion_sensor - st.depletion_model
        explanation.append(f"model_sensor_difference_mm:{diff:.1f}")
    return S.AiAnalysisOut(
        field_id=f.id, model=res.model, model_version=res.version, data_fingerprint=res.data_fingerprint,
        validation_status=res.status, trained_through=res.trained_through,
        metrics=[S.ModelMetric(horizon_days=m.horizon, mae=m.mae, rmse=m.rmse,
                               baseline_mae=m.baseline_mae, skill=m.skill, n_train=m.n_train,
                               n_validation=m.n_validation, interval95=m.interval95)
                 for m in res.metrics],
        predictions=preds,
        backtest=[S.BacktestOut(date=b.day, actual=b.actual, predicted=b.predicted,
                                baseline=b.baseline) for b in res.backtest],
        data_quality={
            "weather_days": complete_days,
            "weather_source": "demo" if farm.is_demo else "open-meteo",
            "sensors_online": online,
            "sensors_total": len(st.sensors),
            "depletion_source": st.depletion_source,
            "model_sensor_difference_mm": None if st.depletion_sensor is None
            else round(st.depletion_sensor - st.depletion_model, 1),
        },
        explanation=explanation,
        limitations=LIMITATIONS + (["demo_data"] if farm.is_demo else []),
    )


# ------------------------------------------------------------------ activity & overview

@router.get("/activity",
    summary="Activity log",
    response_model=list[S.ActivityOut], tags=["activity"])
def activity(s: DB, farm_id: int | None = None, field_id: int | None = None,
             level: str | None = None, category: str | None = None,
             limit: Annotated[int, Query(ge=1, le=500)] = 100):
    q = select(ActivityLog).where(ActivityLog.ts <= svc.now_naive())
    if field_id is not None:
        q = q.where(ActivityLog.field_id == field_id)
    elif farm_id is not None:
        ids = [f.id for f in _farm(s, farm_id).fields]
        q = q.where((ActivityLog.field_id.in_(ids)) | (ActivityLog.field_id.is_(None)))
    if level:
        q = q.where(ActivityLog.level == level)
    if category:
        q = q.where(ActivityLog.category == category)
    rows = s.scalars(q.order_by(ActivityLog.ts.desc()).limit(limit))
    return [S.ActivityOut(id=r.id, ts=r.ts, level=r.level, category=r.category,
                          field_id=r.field_id, code=r.code, params=r.params or {}) for r in rows]


@router.get("/overview",
    summary="Farm overview aggregates",
    response_model=S.OverviewOut, tags=["farms"])
def overview(farm_id: int, s: DB):
    farm = _farm(s, farm_id)
    tz = farm.timezone
    today = to_local(svc.now_naive(), tz).date()
    states = [svc.field_state(s, f) for f in farm.fields]
    recs = [_rec_out(f, *svc.field_recommendation(s, f)) for f in farm.fields]
    vol_today = sum(sum(_volume_by_day(s, f, today, today).values()) for f in farm.fields)
    yday = today - timedelta(days=1)
    vol_yday = sum(sum(_volume_by_day(s, f, yday, yday).values()) for f in farm.fields)
    budgets = [f.daily_water_budget_m3 for f in farm.fields]
    days = svc.daily_weather(s, farm, today, today)
    sensors = [x for st in states for x in st.sensors]
    return S.OverviewOut(
        farm=_farm_out(farm), fields=[S.FieldSummary(**_summary_kwargs(st)) for st in states],
        sensors=[_sensor_out(x) for x in sensors], water_today_m3=round(vol_today, 1),
        water_yesterday_m3=round(vol_yday, 1),
        water_budget_today_m3=None if any(b is None for b in budgets) else sum(budgets),
        et0_today=round(days[0].et0, 2) if days else None, recommendations=recs)
