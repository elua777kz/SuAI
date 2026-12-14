"""Public API contract (v1). The frontend's TypeScript types are generated from the
OpenAPI document produced by these models (see frontend/src/api/schema.d.ts)."""

from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, PlainSerializer


def _utc_iso(v: datetime) -> str:
    v = v.replace(tzinfo=UTC) if v.tzinfo is None else v.astimezone(UTC)
    return v.isoformat().replace("+00:00", "Z")


# Internally timestamps are naive UTC; on the wire they are ISO-8601 with an explicit "Z".
UTCDateTime = Annotated[datetime, PlainSerializer(_utc_iso, return_type=str, when_used="json")]

FieldStatus = Literal["optimal", "attention", "critical"]
SensorStatus = Literal["online", "stale", "offline"]
MoistureStatus = Literal["dry", "optimal", "excessive", "unknown"]


class Meta(BaseModel):
    app: str = "SuAI"
    version: str
    api_version: str = "v1"
    mode: Literal["demo", "live"]
    now: UTCDateTime = Field(description="Server clock (frozen scenario time in demo mode), UTC")
    data_notice: str | None


class ComponentHealth(BaseModel):
    name: str
    status: Literal["ok", "degraded", "down", "unknown"]
    detail: str | None = None
    checked_at: UTCDateTime | None = None


class Health(BaseModel):
    status: Literal["ok", "degraded", "down"]
    version: str
    mode: Literal["demo", "live"]
    components: list[ComponentHealth]
    latest_sensor_reading: UTCDateTime | None
    latest_weather_sync: UTCDateTime | None


class FarmOut(BaseModel):
    id: int
    name: str
    region: str
    latitude: float
    longitude: float
    elevation_m: float
    timezone: str
    is_demo: bool
    field_count: int
    total_area_ha: float


class SensorOut(BaseModel):
    id: int
    code: str
    field_id: int
    field_code: str
    kind: str
    depth_cm: int
    status: SensorStatus
    last_reading_at: UTCDateTime | None
    last_value: float | None = Field(description="Volumetric water content, %")
    age_h: float | None
    battery_pct: float | None
    signal_dbm: float | None


class FieldSummary(BaseModel):
    id: int
    farm_id: int
    code: str
    name: str
    crop: str
    soil: str
    area_ha: float
    irrigation_method: str
    planting_date: date
    flow_rate_m3h: float | None
    daily_water_budget_m3: float | None
    latitude: float
    longitude: float
    stage: str
    days_after_planting: int
    status: FieldStatus
    status_reasons: list[str]
    moisture_status: MoistureStatus
    theta_now: float | None = Field(description="Root-zone volumetric water content, %")
    depletion_mm: float
    depletion_source: Literal["sensor", "model"]
    raw_mm: float
    taw_mm: float
    ks: float


class FieldDetail(FieldSummary):
    farm_name: str
    kc: float
    root_depth_m: float
    p: float
    theta_fc: float = Field(description="%")
    theta_wp: float = Field(description="%")
    theta_refill: float = Field(description="Refill point (θFC − RAW), %")
    depletion_model_mm: float
    depletion_sensor_mm: float | None
    sensors_used: list[str]
    sensors: list[SensorOut]


class MoisturePoint(BaseModel):
    ts: UTCDateTime
    value: float | None


class MoistureSeries(BaseModel):
    sensor_code: str
    depth_cm: int
    status: SensorStatus
    points: list[MoisturePoint] = Field(description="Hourly; value null where no reading")


class MoistureOut(BaseModel):
    field_id: int
    start: UTCDateTime
    end: UTCDateTime
    unit: str = "% VWC"
    target_min: float
    target_max: float
    field_capacity: float
    wilting_point: float
    series: list[MoistureSeries]
    root_zone: list[MoisturePoint]
    min: float | None
    max: float | None
    last: float | None
    last_at: UTCDateTime | None


class BalanceDayOut(BaseModel):
    date: date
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
    root_depth_m: float
    stage: str
    theta_sensor: float | None


class WaterBalanceOut(BaseModel):
    field_id: int
    unit: str = "mm"
    days: list[BalanceDayOut]


class RecommendationOut(BaseModel):
    field_id: int
    generated_at: UTCDateTime
    action: Literal["irrigate", "monitor", "no_action"]
    net_depth_mm: float
    gross_depth_mm: float
    volume_m3: float
    duration_h: float | None
    window_start: UTCDateTime | None
    window_end: UTCDateTime | None
    application_efficiency: float
    depletion_mm: float
    depletion_source: Literal["sensor", "model"]
    raw_mm: float
    taw_mm: float
    etc_next_24h_mm: float
    rain_next_24h_mm: float
    crop_kc: float
    reasons: list[str]
    warnings: list[str]
    method: str = "FAO-56 root-zone water balance (deterministic)"


class HeatmapCell(BaseModel):
    hour: int
    volume_m3: float | None = Field(description="null = no data for this hour")
    rain_mm: float
    sensor_gap: bool


class HeatmapDay(BaseModel):
    date: date
    cells: list[HeatmapCell]
    total_m3: float
    event_count: int


class HeatmapOut(BaseModel):
    field_id: int | None
    days: list[HeatmapDay]
    max_volume_m3: float
    timezone: str


class IrrigationEventOut(BaseModel):
    id: int
    field_id: int
    field_code: str
    start: UTCDateTime
    end: UTCDateTime
    volume_m3: float
    duration_h: float
    source: str


class UsageDay(BaseModel):
    date: date
    volume_m3: float


class FieldUsage(BaseModel):
    field_id: int
    field_code: str
    days: list[UsageDay]
    total_m3: float
    previous_total_m3: float
    daily_budget_m3: float | None


class WaterAnalyticsOut(BaseModel):
    start: date
    end: date
    unit: str = "m³"
    fields: list[FieldUsage]
    total_m3: float
    previous_total_m3: float


class WeatherHourOut(BaseModel):
    ts: UTCDateTime
    temperature: float
    humidity: float
    wind_speed: float
    wind_direction: float
    precipitation: float
    solar_radiation: float
    is_forecast: bool


class WeatherDayOut(BaseModel):
    date: date
    t_max: float
    t_min: float
    rh_mean: float
    wind_2m: float
    solar_mj: float
    precipitation: float
    et0: float
    is_forecast: bool
    complete: bool


class WeatherOut(BaseModel):
    farm_id: int
    source: str
    attribution: str | None
    last_sync: UTCDateTime | None
    hours: list[WeatherHourOut]
    days: list[WeatherDayOut]


class ModelMetric(BaseModel):
    horizon_days: int
    mae: float
    rmse: float
    baseline_mae: float
    skill: float
    n_train: int
    n_validation: int
    interval95: float | None


class PredictionPoint(BaseModel):
    date: date
    et0_ml: float | None
    et0_ml_interval95: float | None
    et0_physical: float | None = Field(description="FAO-56 ET0 from forecast weather")
    etc_ml_mm: float | None
    demand_ml_m3: float | None
    demand_physical_m3: float | None


class BacktestOut(BaseModel):
    date: date
    actual: float
    predicted: float
    baseline: float


class AiAnalysisOut(BaseModel):
    field_id: int
    model: str
    model_version: str
    data_fingerprint: str
    validation_status: Literal["validated", "not_better_than_baseline", "insufficient_data"]
    trained_through: date | None
    metrics: list[ModelMetric]
    predictions: list[PredictionPoint]
    backtest: list[BacktestOut]
    data_quality: dict[str, float | int | str | None]
    explanation: list[str] = Field(description="Template-generated, deterministic explanation codes")
    limitations: list[str]


class ActivityOut(BaseModel):
    id: int
    ts: UTCDateTime
    level: Literal["info", "warning", "critical"]
    category: str
    field_id: int | None
    code: str
    params: dict


class OverviewOut(BaseModel):
    farm: FarmOut
    fields: list[FieldSummary]
    sensors: list[SensorOut]
    water_today_m3: float
    water_yesterday_m3: float
    water_budget_today_m3: float | None
    et0_today: float | None
    recommendations: list[RecommendationOut]


class ReadingIn(BaseModel):
    ts: datetime = Field(description="Measurement time; naive values are read as UTC")
    vwc_pct: float = Field(ge=0, le=100, description="Volumetric water content, %")
    battery_pct: float | None = Field(default=None, ge=0, le=100)
    signal_dbm: float | None = Field(default=None, ge=-150, le=0)


class ReadingsIn(BaseModel):
    readings: list[ReadingIn] = Field(min_length=1, max_length=5000)


class IngestResult(BaseModel):
    accepted: int
