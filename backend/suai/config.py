"""Runtime configuration (environment variables prefixed with SUAI_)."""

from __future__ import annotations

from datetime import datetime
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="SUAI_", env_file=".env", extra="ignore")

    # "demo": seeds a synthetic, clearly labelled dataset and freezes the clock at
    # `demo_anchor`. "live": real clock, real weather provider, sensor ingestion only.
    mode: str = "demo"
    demo_anchor: datetime = datetime.fromisoformat("2026-07-20T14:00:00+05:00")
    database_url: str = "sqlite:///./suai.db"
    # Shared secret for sensor ingestion (POST /api/v1/sensors/{code}/readings).
    # Ingestion is disabled while this is empty.
    ingest_key: str = ""
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    weather_provider_url: str = "https://api.open-meteo.com/v1/forecast"
    # A reading older than this is reported as stale; offline after `offline_after_h`.
    stale_after_h: float = 3.0
    offline_after_h: float = 24.0
    # Built frontend (``npm run build``) served at "/" when present; empty disables it.
    static_dir: str = str(Path(__file__).resolve().parents[2] / "frontend" / "dist")


@lru_cache
def get_settings() -> Settings:
    return Settings()
