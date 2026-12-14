"""Typical soil water characteristics, FAO-56 Table 19 (mid-range values, m³/m³)."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class SoilParams:
    key: str
    theta_fc: float  # field capacity
    theta_wp: float  # permanent wilting point

    @property
    def available_water(self) -> float:
        """θFC − θWP, m³/m³."""
        return self.theta_fc - self.theta_wp


SOILS: dict[str, SoilParams] = {
    "sand": SoilParams("sand", 0.12, 0.045),
    "loamy_sand": SoilParams("loamy_sand", 0.15, 0.065),
    "sandy_loam": SoilParams("sandy_loam", 0.23, 0.10),
    "loam": SoilParams("loam", 0.25, 0.12),
    "silt_loam": SoilParams("silt_loam", 0.29, 0.15),
    "silt": SoilParams("silt", 0.32, 0.15),
    "clay_loam": SoilParams("clay_loam", 0.34, 0.21),
    "clay": SoilParams("clay", 0.36, 0.22),
}
