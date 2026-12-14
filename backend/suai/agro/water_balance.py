"""Root-zone soil water balance, FAO-56 Chapter 8 (eqs. 82-86)."""

from __future__ import annotations

from dataclasses import dataclass

from .crops import adjusted_depletion_fraction
from .soils import SoilParams


def total_available_water(soil: SoilParams, root_depth_m: float) -> float:
    """TAW in mm, eq. 82."""
    return 1000 * soil.available_water * root_depth_m


def effective_rainfall(precip_mm: float) -> float:
    """Simple effective rainfall: daily rain below 2 mm is assumed lost to
    interception/evaporation from the canopy; 85 % of the remainder infiltrates.
    A conservative simplification of USDA-SCS methods; documented in docs/methodology.md."""
    if precip_mm < 2.0:
        return 0.0
    return 0.85 * precip_mm


def water_stress_coefficient(depletion_mm: float, taw: float, raw: float, p: float) -> float:
    """Ks, eq. 84."""
    if depletion_mm <= raw:
        return 1.0
    if taw <= 0:
        return 0.0
    return max(0.0, (taw - depletion_mm) / ((1 - p) * taw))


@dataclass(frozen=True)
class BalanceStep:
    depletion_start: float
    depletion_end: float
    taw: float
    raw: float
    p: float
    ks: float
    etc: float  # potential ETc = Kc·ET0, mm
    etc_adj: float  # Ks·Kc·ET0, mm
    effective_rain: float
    irrigation: float
    deep_percolation: float


def step(
    *,
    depletion_prev: float,
    et0: float,
    kc: float,
    precip_mm: float,
    irrigation_mm: float,
    soil: SoilParams,
    root_depth_m: float,
    p_table: float,
) -> BalanceStep:
    """One daily step of eq. 85 (runoff and capillary rise neglected)."""
    taw = total_available_water(soil, root_depth_m)
    etc = kc * et0
    p = adjusted_depletion_fraction(p_table, etc)
    raw = p * taw
    dr_prev = min(max(depletion_prev, 0.0), taw)
    ks = water_stress_coefficient(dr_prev, taw, raw, p)
    etc_adj = ks * etc
    pe = effective_rainfall(precip_mm)
    dr = dr_prev - pe - irrigation_mm + etc_adj
    dp = 0.0
    if dr < 0:
        dp = -dr
        dr = 0.0
    dr = min(dr, taw)
    return BalanceStep(dr_prev, dr, taw, raw, p, ks, etc, etc_adj, pe, irrigation_mm, dp)


def depletion_from_moisture(theta: float, soil: SoilParams, root_depth_m: float) -> float:
    """Root-zone depletion (mm) from a measured volumetric water content (m³/m³)."""
    return max(0.0, 1000 * (soil.theta_fc - theta) * root_depth_m)
