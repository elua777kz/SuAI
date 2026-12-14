"""Experimental ET0 forecaster: direct multi-horizon ridge regression on daily weather.

Predicts reference evapotranspiration for the next 1..H days from the last complete
day's weather. Evaluated chronologically (last 25 % of days held out) against a
persistence baseline (tomorrow's ET0 = today's ET0). The empirical interval is
derived from hold-out residuals and is only reported when the hold-out has at least
10 samples.
"""

from __future__ import annotations

import hashlib
import math
from dataclasses import dataclass, field
from datetime import date

import numpy as np

from ..services.weather import DayWeather

MODEL_NAME = "suai-et0-ridge"
MODEL_VERSION = "1.0.0"
HORIZON = 3
RIDGE_ALPHA = 1.0
MIN_TRAIN = 14


def _features(days: list[DayWeather], i: int) -> list[float]:
    d = days[i]
    prev = days[i - 1]
    doy = d.day.timetuple().tm_yday
    return [
        d.et0, prev.et0, d.t_max, d.t_min, d.rh_mean, d.wind_2m, d.solar_mj, d.precipitation,
        math.sin(2 * math.pi * doy / 365), math.cos(2 * math.pi * doy / 365),
    ]


@dataclass
class HorizonMetrics:
    horizon: int
    mae: float
    rmse: float
    baseline_mae: float
    skill: float  # 1 − MAE/MAE_baseline
    n_train: int
    n_validation: int
    interval95: float | None


@dataclass
class BacktestPoint:
    day: date
    actual: float
    predicted: float
    baseline: float


@dataclass
class ForecastResult:
    model: str
    version: str
    data_fingerprint: str
    status: str  # validated | not_better_than_baseline | insufficient_data
    metrics: list[HorizonMetrics] = field(default_factory=list)
    predictions: list[tuple[date, float, float | None]] = field(default_factory=list)
    backtest: list[BacktestPoint] = field(default_factory=list)
    trained_through: date | None = None


def _fit(x: np.ndarray, y: np.ndarray):
    mu = x.mean(axis=0)
    sd = x.std(axis=0)
    sd[sd == 0] = 1.0
    z = (x - mu) / sd
    z1 = np.hstack([np.ones((len(z), 1)), z])
    reg = RIDGE_ALPHA * np.eye(z1.shape[1])
    reg[0, 0] = 0.0
    w = np.linalg.solve(z1.T @ z1 + reg, z1.T @ y)
    return mu, sd, w


def _predict(model, x: np.ndarray) -> np.ndarray:
    mu, sd, w = model
    z = (x - mu) / sd
    return np.hstack([np.ones((len(z), 1)), z]) @ w


def forecast_et0(history: list[DayWeather]) -> ForecastResult:
    days = [d for d in history if d.complete and not d.is_forecast]
    fp = hashlib.sha256(
        ";".join(f"{d.day}:{d.et0:.3f}" for d in days).encode()
    ).hexdigest()[:10]
    res = ForecastResult(MODEL_NAME, MODEL_VERSION, fp, "insufficient_data",
                         trained_through=days[-1].day if days else None)
    if len(days) < MIN_TRAIN + HORIZON + 8:
        return res

    all_better = True
    for h in range(1, HORIZON + 1):
        idx = list(range(1, len(days) - h))
        x = np.array([_features(days, i) for i in idx])
        y = np.array([days[i + h].et0 for i in idx])
        base = np.array([days[i].et0 for i in idx])
        split = int(len(idx) * 0.75)
        model = _fit(x[:split], y[:split])
        pred = _predict(model, x[split:])
        err = pred - y[split:]
        mae = float(np.mean(np.abs(err)))
        rmse = float(np.sqrt(np.mean(err ** 2)))
        bmae = float(np.mean(np.abs(base[split:] - y[split:])))
        n_val = len(err)
        interval = float(np.quantile(np.abs(err), 0.95)) if n_val >= 10 else None
        skill = 1 - mae / bmae if bmae > 0 else 0.0
        all_better &= skill > 0.05
        res.metrics.append(HorizonMetrics(h, round(mae, 3), round(rmse, 3), round(bmae, 3),
                                          round(skill, 3), split, n_val,
                                          None if interval is None else round(interval, 3)))
        if h == 1:
            for k, i in enumerate(idx[split:]):
                res.backtest.append(BacktestPoint(days[i + 1].day, round(days[i + 1].et0, 3),
                                                  round(float(pred[k]), 3), round(days[i].et0, 3)))
        # Refit on all data for the live prediction.
        full = _fit(x, y)
        p = float(_predict(full, np.array([_features(days, len(days) - 1)]))[0])
        from datetime import timedelta

        res.predictions.append((days[-1].day + timedelta(days=h), round(max(p, 0.0), 3),
                                None if interval is None else round(interval, 3)))
    res.status = "validated" if all_better else "not_better_than_baseline"
    return res
