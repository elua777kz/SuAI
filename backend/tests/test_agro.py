from datetime import date, timedelta

import pytest

from suai.agro.crops import CROPS, adjusted_depletion_fraction, crop_state
from suai.agro.irrigation import HourlyConditions, best_window, recommend
from suai.agro.soils import SOILS
from suai.agro.water_balance import (
    depletion_from_moisture,
    effective_rainfall,
    step,
    total_available_water,
    water_stress_coefficient,
)


def test_crop_state_stages_and_interpolation():
    maize = CROPS["maize"]
    planting = date(2026, 5, 1)
    assert crop_state(maize, planting, date(2026, 5, 10)).stage == "initial"
    dev = crop_state(maize, planting, planting + timedelta(days=30 + 20))  # halfway through development
    assert dev.stage == "development"
    assert dev.kc == pytest.approx((maize.kc_ini + maize.kc_mid) / 2, abs=1e-6)
    mid = crop_state(maize, planting, date(2026, 7, 20))
    assert mid.stage == "mid_season" and mid.kc == maize.kc_mid
    assert mid.root_depth_m == maize.root_depth_max_m
    assert crop_state(maize, planting, date(2026, 12, 1)).stage == "harvested"


def test_adjusted_p_bounds():
    assert adjusted_depletion_fraction(0.5, 5) == pytest.approx(0.5)
    assert adjusted_depletion_fraction(0.5, 8) == pytest.approx(0.38)
    assert adjusted_depletion_fraction(0.78, 0) == 0.8
    assert adjusted_depletion_fraction(0.12, 20) == 0.1


def test_taw_loam():
    # loam: (0.25 − 0.12) × 1000 × 1.0 m = 130 mm
    assert total_available_water(SOILS["loam"], 1.0) == pytest.approx(130)


def test_effective_rainfall():
    assert effective_rainfall(1.5) == 0
    assert effective_rainfall(10) == pytest.approx(8.5)


def test_ks():
    assert water_stress_coefficient(10, 100, 50, 0.5) == 1.0
    assert water_stress_coefficient(75, 100, 50, 0.5) == pytest.approx(0.5)
    assert water_stress_coefficient(100, 100, 50, 0.5) == 0.0


def test_balance_step_conserves_water():
    soil = SOILS["loam"]
    b = step(depletion_prev=20, et0=6, kc=1.0, precip_mm=0, irrigation_mm=0, soil=soil,
             root_depth_m=1.0, p_table=0.5)
    assert b.depletion_end == pytest.approx(26)
    # Irrigation larger than depletion → excess becomes deep percolation, Dr = 0
    b = step(depletion_prev=20, et0=6, kc=1.0, precip_mm=0, irrigation_mm=40, soil=soil,
             root_depth_m=1.0, p_table=0.5)
    assert b.depletion_end == 0 and b.deep_percolation == pytest.approx(14)


def test_depletion_from_moisture():
    assert depletion_from_moisture(0.20, SOILS["loam"], 0.5) == pytest.approx(25)
    assert depletion_from_moisture(0.30, SOILS["loam"], 0.5) == 0


def _flat_forecast(n=36, wind=2.0):
    return [HourlyConditions(i, wind, 0.0, 0.0) for i in range(n)]


def test_recommend_irrigate_volume_and_duration():
    r = recommend(depletion_mm=60, raw_mm=50, taw_mm=120, etc_next_24h_mm=6, rain_next_24h_mm=0,
                  area_ha=10, method="drip", flow_rate_m3h=100, hourly_forecast=_flat_forecast())
    assert r.action == "irrigate"
    assert r.net_depth_mm == 60
    assert r.gross_depth_mm == pytest.approx(66.7, abs=0.1)
    assert r.volume_m3 == pytest.approx(6667, abs=1)
    assert r.duration_h == pytest.approx(66.7, abs=0.1)
    assert "duration_exceeds_single_window" in r.warnings


def test_recommend_missing_flow_rate_warning():
    r = recommend(depletion_mm=60, raw_mm=50, taw_mm=120, etc_next_24h_mm=6, rain_next_24h_mm=0,
                  area_ha=10, method="furrow", flow_rate_m3h=None, hourly_forecast=_flat_forecast())
    assert r.duration_h is None and "missing_flow_rate" in r.warnings


def test_recommend_no_action_and_rain():
    r = recommend(depletion_mm=10, raw_mm=50, taw_mm=120, etc_next_24h_mm=5, rain_next_24h_mm=0,
                  area_ha=10, method="drip", flow_rate_m3h=100, hourly_forecast=_flat_forecast())
    assert r.action == "no_action" and r.volume_m3 == 0
    r = recommend(depletion_mm=55, raw_mm=50, taw_mm=120, etc_next_24h_mm=5, rain_next_24h_mm=60,
                  area_ha=10, method="drip", flow_rate_m3h=100, hourly_forecast=_flat_forecast())
    assert r.action == "monitor" and "forecast_rain_subtracted" in r.reasons


def test_best_window_avoids_wind_and_rain():
    hours = [HourlyConditions(i, 5.0 if i < 10 else 1.0, 0.0, 2.0 if 10 <= i < 12 else 0.0)
             for i in range(36)]
    assert best_window(hours, 4, "sprinkler") == 12
