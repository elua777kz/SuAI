"""Hourly → daily weather aggregation and ET0."""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

from ..agro.et0 import DailyWeather, reference_et0


@dataclass
class HourLike:
    ts: datetime  # naive UTC
    temperature: float
    humidity: float
    wind_speed: float
    wind_direction: float
    precipitation: float
    solar_radiation: float
    is_forecast: bool = False


@dataclass
class DayWeather:
    day: date
    t_max: float
    t_min: float
    rh_max: float
    rh_min: float
    rh_mean: float
    wind_2m: float
    solar_mj: float
    precipitation: float
    et0: float
    hours: int
    is_forecast: bool

    @property
    def complete(self) -> bool:
        return self.hours >= 20


def to_local(ts_utc_naive: datetime, tz: str) -> datetime:
    return ts_utc_naive.replace(tzinfo=UTC).astimezone(ZoneInfo(tz))


def local_midnight_utc(day: date, tz: str) -> datetime:
    """Naive UTC timestamp of local midnight starting `day`."""
    local = datetime(day.year, day.month, day.day, tzinfo=ZoneInfo(tz))
    return local.astimezone(UTC).replace(tzinfo=None)


def aggregate_daily(hours: list, tz: str, lat: float, elevation_m: float) -> list[DayWeather]:
    buckets: dict[date, list] = defaultdict(list)
    for h in hours:
        buckets[to_local(h.ts, tz).date()].append(h)
    out: list[DayWeather] = []
    for d in sorted(buckets):
        hs = buckets[d]
        temps = [h.temperature for h in hs]
        rhs = [h.humidity for h in hs]
        solar_mj = sum(h.solar_radiation for h in hs) * 3600 / 1e6
        if len(hs) < 24:  # scale partial days so ET0 stays a daily rate
            solar_mj = solar_mj * 24 / len(hs) if hs else 0.0
        w = DailyWeather(
            t_max=max(temps),
            t_min=min(temps),
            solar_radiation=solar_mj,
            wind_2m=sum(h.wind_speed for h in hs) / len(hs),
            rh_max=max(rhs),
            rh_min=min(rhs),
        )
        et0 = reference_et0(w, lat, elevation_m, d.timetuple().tm_yday).et0
        out.append(
            DayWeather(
                day=d,
                t_max=w.t_max,
                t_min=w.t_min,
                rh_max=w.rh_max or 0,
                rh_min=w.rh_min or 0,
                rh_mean=sum(rhs) / len(rhs),
                wind_2m=w.wind_2m,
                solar_mj=solar_mj,
                precipitation=sum(h.precipitation for h in hs),
                et0=et0,
                hours=len(hs),
                is_forecast=all(h.is_forecast for h in hs),
            )
        )
    return out


def hours_between(start: datetime, end: datetime) -> list[datetime]:
    out = []
    t = start
    while t < end:
        out.append(t)
        t += timedelta(hours=1)
    return out
