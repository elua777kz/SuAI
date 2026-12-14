from datetime import date, timedelta

import numpy as np

from suai.ml.et0_forecaster import forecast_et0
from suai.services.weather import DayWeather


def _days(n, fn):
    out = []
    for i in range(n):
        et0 = fn(i)
        out.append(DayWeather(day=date(2026, 5, 1) + timedelta(days=i), t_max=25 + et0, t_min=12,
                              rh_max=80, rh_min=30, rh_mean=50, wind_2m=2, solar_mj=et0 * 4,
                              precipitation=0, et0=et0, hours=24, is_forecast=False))
    return out


def test_insufficient_data():
    assert forecast_et0(_days(10, lambda i: 5.0)).status == "insufficient_data"


def test_learns_predictable_signal_and_beats_persistence():
    # A deterministic 4-day cycle: persistence is poor, a regression on lagged values is exact-ish.
    res = forecast_et0(_days(60, lambda i: 5 + 1.5 * np.sin(i * np.pi / 2)))
    assert res.status == "validated"
    assert res.metrics[0].mae < res.metrics[0].baseline_mae
    assert len(res.predictions) == 3
    assert res.backtest and all(p.predicted >= -1 for p in res.backtest)


def test_reports_honestly_when_not_better():
    rng = np.random.default_rng(0)
    res = forecast_et0(_days(60, lambda i: 5 + float(np.cumsum(rng.normal(0, 0.5, 60))[i])))
    assert res.status in ("validated", "not_better_than_baseline")
    m = res.metrics[0]
    assert (m.skill > 0.05) == (res.status == "validated") or res.status == "not_better_than_baseline"
