"""Single source of "now". In demo mode the clock is frozen at the scenario anchor so
that the synthetic dataset stays internally consistent; the UI always shows which
clock is in use."""

from __future__ import annotations

from datetime import UTC, datetime

from .config import get_settings


def now() -> datetime:
    s = get_settings()
    if s.mode == "demo":
        return s.demo_anchor.astimezone(UTC)
    return datetime.now(UTC)
