"""Open-Meteo forecast client (https://open-meteo.com, CC BY 4.0 data, no API key).

Used only in live mode. Results are stored as hourly rows with source "open-meteo".
Attribution is shown in the UI wherever these data appear."""

from __future__ import annotations

from datetime import datetime

import httpx

from ..agro.et0 import wind_speed_at_2m

HOURLY = (
    "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,"
    "precipitation,shortwave_radiation"
)


def fetch_hourly(url: str, lat: float, lon: float, past_days: int = 7, forecast_days: int = 7,
                 client: httpx.Client | None = None) -> list[dict]:
    params = {
        "latitude": lat, "longitude": lon, "hourly": HOURLY, "wind_speed_unit": "ms",
        "timezone": "UTC", "past_days": past_days, "forecast_days": forecast_days,
    }
    c = client or httpx.Client(timeout=15)
    try:
        r = c.get(url, params=params)
        r.raise_for_status()
        data = r.json()["hourly"]
    finally:
        if client is None:
            c.close()
    rows = []
    for i, t in enumerate(data["time"]):
        vals = [data[k][i] for k in HOURLY.split(",")]
        if any(v is None for v in vals):
            continue  # keep gaps as gaps
        temp, rh, wind10, wdir, precip, rad = vals
        rows.append(dict(
            ts=datetime.fromisoformat(t), temperature=temp, humidity=rh,
            # 10 m → 2 m, FAO-56 eq. 47
            wind_speed=round(wind_speed_at_2m(wind10, 10.0), 2), wind_direction=wdir,
            precipitation=precip, solar_radiation=rad,
        ))
    return rows
