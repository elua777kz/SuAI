"""Irrigation recommendation from the root-zone water balance."""

from __future__ import annotations

from dataclasses import dataclass, field

# Typical application efficiencies (FAO Irrigation Water Management, Training manual 4).
APPLICATION_EFFICIENCY: dict[str, float] = {
    "drip": 0.90,
    "sprinkler": 0.75,
    "center_pivot": 0.85,
    "furrow": 0.60,
}


MAX_SESSION_H = 12


@dataclass
class HourlyConditions:
    hour_index: int  # hours from now
    wind_speed: float  # m/s
    solar_radiation: float  # W/m²
    precip_mm: float


@dataclass
class Recommendation:
    action: str  # "irrigate" | "monitor" | "no_action"
    net_depth_mm: float
    gross_depth_mm: float
    volume_m3: float
    duration_h: float | None
    window_start_offset_h: int | None
    window_length_h: int | None
    application_efficiency: float
    reasons: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def best_window(
    hours: list[HourlyConditions], length_h: int, method: str
) -> int | None:
    """Pick the start offset (within the next 24 h) that minimises evaporation and
    drift losses: lowest wind (weighted heavily for sprinkler/pivot) and radiation,
    excluding hours with rain."""
    if not hours or length_h <= 0:
        return None
    length_h = min(length_h, len(hours))
    wind_weight = 3.0 if method in ("sprinkler", "center_pivot") else 1.0
    best: tuple[float, int] | None = None
    for start in range(0, min(24, len(hours) - length_h + 1)):
        chunk = hours[start : start + length_h]
        if any(h.precip_mm > 0.5 for h in chunk):
            continue
        score = sum(wind_weight * h.wind_speed + h.solar_radiation / 200 for h in chunk)
        if best is None or score < best[0]:
            best = (score, start)
    return None if best is None else best[1]


def recommend(
    *,
    depletion_mm: float,
    raw_mm: float,
    taw_mm: float,
    etc_next_24h_mm: float,
    rain_next_24h_mm: float,
    area_ha: float,
    method: str,
    flow_rate_m3h: float | None,
    hourly_forecast: list[HourlyConditions],
) -> Recommendation:
    eff = APPLICATION_EFFICIENCY.get(method, 0.7)
    reasons: list[str] = []
    warnings: list[str] = []

    projected = depletion_mm + etc_next_24h_mm - rain_next_24h_mm
    if depletion_mm >= raw_mm or projected >= raw_mm:
        net = max(0.0, depletion_mm - rain_next_24h_mm)
        if depletion_mm >= raw_mm:
            reasons.append("depletion_exceeds_raw")
        else:
            reasons.append("depletion_will_exceed_raw_24h")
        if rain_next_24h_mm > 0:
            reasons.append("forecast_rain_subtracted")
        action = "irrigate" if net > 0 else "monitor"
    elif projected >= 0.7 * raw_mm:
        net = 0.0
        action = "monitor"
        reasons.append("approaching_raw")
    else:
        net = 0.0
        action = "no_action"
        reasons.append("within_readily_available_water")

    gross = net / eff if net > 0 else 0.0
    volume = gross * area_ha * 10  # 1 mm over 1 ha = 10 m³
    duration = None
    if volume > 0:
        if flow_rate_m3h and flow_rate_m3h > 0:
            duration = volume / flow_rate_m3h
        else:
            warnings.append("missing_flow_rate")
    window_start = None
    window_len = None
    if action == "irrigate":
        window_len = max(1, min(MAX_SESSION_H, round(duration))) if duration else 6
        if duration and duration > MAX_SESSION_H:
            warnings.append("duration_exceeds_single_window")
        window_start = best_window(hourly_forecast, window_len, method)
        if not hourly_forecast:
            warnings.append("missing_forecast")
    if taw_mm <= 0:
        warnings.append("invalid_taw")
    return Recommendation(
        action=action,
        net_depth_mm=round(net, 1),
        gross_depth_mm=round(gross, 1),
        volume_m3=round(volume, 0),
        duration_h=None if duration is None else round(duration, 1),
        window_start_offset_h=window_start,
        window_length_h=window_len,
        application_efficiency=eff,
        reasons=reasons,
        warnings=warnings,
    )
