import pytest

from suai.agro.et0 import (
    DailyWeather,
    atmospheric_pressure,
    extraterrestrial_radiation,
    reference_et0,
    saturation_vapour_pressure,
    wind_speed_at_2m,
)


def test_saturation_vapour_pressure_table():
    # FAO-56 Annex 2, Table 2.3
    assert saturation_vapour_pressure(21.5) == pytest.approx(2.564, abs=0.005)
    assert saturation_vapour_pressure(12.3) == pytest.approx(1.431, abs=0.005)


def test_atmospheric_pressure_example2():
    # FAO-56 Example 2: z = 1800 m → P = 81.8 kPa
    assert atmospheric_pressure(1800) == pytest.approx(81.8, abs=0.1)


def test_extraterrestrial_radiation_example8():
    # FAO-56 Example 8: 20°S, 3 September (J = 246) → Ra = 32.2 MJ m-2 day-1
    assert extraterrestrial_radiation(-20.0, 246) == pytest.approx(32.2, abs=0.1)


def test_wind_conversion_example14():
    # FAO-56 Example 14: 3.2 m/s at 10 m → 2.4 m/s at 2 m
    assert wind_speed_at_2m(3.2, 10) == pytest.approx(2.4, abs=0.05)


def test_et0_example18_brussels():
    # FAO-56 Example 18: Brussels, 6 July → ET0 = 3.9 mm/day
    w = DailyWeather(t_max=21.5, t_min=12.3, solar_radiation=22.07, wind_2m=2.078, rh_max=84, rh_min=63)
    r = reference_et0(w, lat_deg=50.8, elevation_m=100, day_of_year=187)
    assert r.et0 == pytest.approx(3.9, abs=0.1)
    assert r.net_radiation == pytest.approx(13.28, abs=0.15)
    assert r.actual_vapour_pressure == pytest.approx(1.409, abs=0.01)


def test_et0_requires_humidity():
    with pytest.raises(ValueError):
        reference_et0(DailyWeather(t_max=30, t_min=15, solar_radiation=20, wind_2m=2), 43, 700, 200)


def test_et0_never_negative():
    w = DailyWeather(t_max=2, t_min=-3, solar_radiation=1, wind_2m=0.5, rh_mean=99)
    assert reference_et0(w, 50, 100, 10).et0 >= 0
