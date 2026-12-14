"""Crop coefficients and growth stages (FAO-56 Tables 11, 12 and 22).

Values are the FAO-56 tabulated standard values (sub-humid climate, RHmin ≈ 45 %,
u2 ≈ 2 m/s). Stage lengths are typical values for Central Asian planting dates and
should be calibrated locally.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class CropParams:
    key: str
    kc_ini: float
    kc_mid: float
    kc_end: float
    stage_days: tuple[int, int, int, int]  # initial, development, mid-season, late-season
    root_depth_min_m: float
    root_depth_max_m: float
    depletion_fraction: float  # p, FAO-56 Table 22 (for ETc ≈ 5 mm/day)


CROPS: dict[str, CropParams] = {
    "maize": CropParams("maize", 0.30, 1.20, 0.35, (30, 40, 50, 30), 0.15, 1.00, 0.55),
    "potato": CropParams("potato", 0.50, 1.15, 0.75, (25, 30, 45, 30), 0.15, 0.50, 0.35),
    "sugar_beet": CropParams("sugar_beet", 0.35, 1.20, 0.70, (25, 35, 50, 50), 0.15, 0.90, 0.55),
    "cotton": CropParams("cotton", 0.35, 1.18, 0.60, (30, 50, 60, 55), 0.15, 1.20, 0.65),
    "tomato": CropParams("tomato", 0.60, 1.15, 0.80, (30, 40, 40, 25), 0.15, 0.80, 0.40),
    "wheat": CropParams("wheat", 0.30, 1.15, 0.25, (20, 25, 60, 30), 0.15, 1.20, 0.55),
}

STAGES = ("initial", "development", "mid_season", "late_season", "harvested")


@dataclass(frozen=True)
class CropState:
    stage: str
    days_after_planting: int
    kc: float
    root_depth_m: float
    stage_progress: float  # 0..1 within the current stage


def crop_state(crop: CropParams, planting: date, on: date) -> CropState:
    """Kc (FAO-56 eq. 66 linear interpolation) and root depth for a given day."""
    dap = (on - planting).days
    l_ini, l_dev, l_mid, l_late = crop.stage_days
    total = sum(crop.stage_days)
    zr_range = crop.root_depth_max_m - crop.root_depth_min_m

    if dap < 0:
        return CropState("initial", dap, crop.kc_ini, crop.root_depth_min_m, 0.0)
    if dap < l_ini:
        return CropState("initial", dap, crop.kc_ini, crop.root_depth_min_m, dap / l_ini)
    if dap < l_ini + l_dev:
        f = (dap - l_ini) / l_dev
        kc = crop.kc_ini + f * (crop.kc_mid - crop.kc_ini)
        return CropState("development", dap, kc, crop.root_depth_min_m + f * zr_range, f)
    if dap < l_ini + l_dev + l_mid:
        f = (dap - l_ini - l_dev) / l_mid
        return CropState("mid_season", dap, crop.kc_mid, crop.root_depth_max_m, f)
    if dap < total:
        f = (dap - l_ini - l_dev - l_mid) / l_late
        kc = crop.kc_mid + f * (crop.kc_end - crop.kc_mid)
        return CropState("late_season", dap, kc, crop.root_depth_max_m, f)
    return CropState("harvested", dap, crop.kc_end, crop.root_depth_max_m, 1.0)


def adjusted_depletion_fraction(p_table: float, etc_mm: float) -> float:
    """p adjusted for evaporative demand, FAO-56 Table 22 footnote (0.1 ≤ p ≤ 0.8)."""
    return max(0.1, min(0.8, p_table + 0.04 * (5 - etc_mm)))
