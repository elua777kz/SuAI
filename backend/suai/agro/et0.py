"""FAO-56 Penman-Monteith reference evapotranspiration (daily time step).

Reference: Allen, R.G., Pereira, L.S., Raes, D., Smith, M. (1998).
Crop evapotranspiration — Guidelines for computing crop water requirements.
FAO Irrigation and Drainage Paper 56. Equation numbers refer to that document.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

SOLAR_CONSTANT = 0.0820  # MJ m-2 min-1
STEFAN_BOLTZMANN = 4.903e-9  # MJ K-4 m-2 day-1
ALBEDO = 0.23


def saturation_vapour_pressure(t: float) -> float:
    """e°(T) in kPa, eq. 11."""
    return 0.6108 * math.exp(17.27 * t / (t + 237.3))


def slope_vapour_pressure_curve(t: float) -> float:
    """Δ in kPa °C-1, eq. 13."""
    return 4098 * saturation_vapour_pressure(t) / (t + 237.3) ** 2


def atmospheric_pressure(elevation_m: float) -> float:
    """P in kPa, eq. 7."""
    return 101.3 * ((293 - 0.0065 * elevation_m) / 293) ** 5.26


def psychrometric_constant(elevation_m: float) -> float:
    """γ in kPa °C-1, eq. 8."""
    return 0.665e-3 * atmospheric_pressure(elevation_m)


def extraterrestrial_radiation(lat_deg: float, day_of_year: int) -> float:
    """Ra in MJ m-2 day-1, eqs. 21-25."""
    phi = math.radians(lat_deg)
    dr = 1 + 0.033 * math.cos(2 * math.pi / 365 * day_of_year)
    delta = 0.409 * math.sin(2 * math.pi / 365 * day_of_year - 1.39)
    ws = math.acos(max(-1.0, min(1.0, -math.tan(phi) * math.tan(delta))))
    return (
        24 * 60 / math.pi * SOLAR_CONSTANT * dr
        * (ws * math.sin(phi) * math.sin(delta) + math.cos(phi) * math.cos(delta) * math.sin(ws))
    )


def wind_speed_at_2m(speed: float, height_m: float) -> float:
    """Convert wind speed measured at height z to 2 m, eq. 47."""
    return speed * 4.87 / math.log(67.8 * height_m - 5.42)


@dataclass(frozen=True)
class DailyWeather:
    t_max: float  # °C
    t_min: float  # °C
    solar_radiation: float  # Rs, MJ m-2 day-1
    wind_2m: float  # m s-1
    rh_mean: float | None = None  # %
    rh_max: float | None = None  # %
    rh_min: float | None = None  # %


@dataclass(frozen=True)
class Et0Result:
    et0: float  # mm day-1
    net_radiation: float  # MJ m-2 day-1
    actual_vapour_pressure: float  # kPa
    vapour_pressure_deficit: float  # kPa


def actual_vapour_pressure(w: DailyWeather) -> float:
    """ea in kPa: eq. 17 when RHmax/RHmin are known, else eq. 19 (RHmean)."""
    es_max = saturation_vapour_pressure(w.t_max)
    es_min = saturation_vapour_pressure(w.t_min)
    if w.rh_max is not None and w.rh_min is not None:
        return (es_min * w.rh_max / 100 + es_max * w.rh_min / 100) / 2
    if w.rh_mean is None:
        raise ValueError("Relative humidity (mean or max/min) is required")
    return w.rh_mean / 100 * (es_max + es_min) / 2


def reference_et0(w: DailyWeather, lat_deg: float, elevation_m: float, day_of_year: int) -> Et0Result:
    """Daily ET0 (mm/day), FAO-56 eq. 6, with soil heat flux G = 0 for daily steps."""
    t_mean = (w.t_max + w.t_min) / 2
    delta = slope_vapour_pressure_curve(t_mean)
    gamma = psychrometric_constant(elevation_m)
    es = (saturation_vapour_pressure(w.t_max) + saturation_vapour_pressure(w.t_min)) / 2
    ea = actual_vapour_pressure(w)

    ra = extraterrestrial_radiation(lat_deg, day_of_year)
    rso = (0.75 + 2e-5 * elevation_m) * ra  # eq. 37
    rns = (1 - ALBEDO) * w.solar_radiation  # eq. 38
    rs_rso = min(w.solar_radiation / rso, 1.0) if rso > 0 else 0.0
    rnl = (
        STEFAN_BOLTZMANN
        * ((w.t_max + 273.16) ** 4 + (w.t_min + 273.16) ** 4) / 2
        * (0.34 - 0.14 * math.sqrt(max(ea, 0.0)))
        * (1.35 * rs_rso - 0.35)
    )  # eq. 39
    rn = rns - rnl
    g = 0.0

    numerator = 0.408 * delta * (rn - g) + gamma * 900 / (t_mean + 273) * w.wind_2m * (es - ea)
    denominator = delta + gamma * (1 + 0.34 * w.wind_2m)
    return Et0Result(
        et0=max(0.0, numerator / denominator),
        net_radiation=rn,
        actual_vapour_pressure=ea,
        vapour_pressure_deficit=es - ea,
    )
