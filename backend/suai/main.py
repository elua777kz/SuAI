"""FastAPI application entry point: `uvicorn suai.main:app`."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy import select

from . import __version__
from .api.routes import router
from .config import get_settings
from .db import Base, SessionLocal, engine
from .models import Farm


def init_db() -> None:
    Base.metadata.create_all(engine)
    if get_settings().mode == "demo":
        from .demo.generator import seed_demo

        with SessionLocal() as s:
            if s.scalar(select(Farm.id).limit(1)) is None:
                seed_demo(s)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
    title="SuAI API",
    version=__version__,
    description="Irrigation intelligence: FAO-56 water balance, sensor telemetry and "
    "experimental ML forecasting. All volumes in m³, depths in mm, times in UTC.",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-API-Key"],
)
app.include_router(router)


def _mount_frontend(static_dir: str) -> None:
    """Serve the built single-page app; unknown non-API paths fall back to index.html."""
    root = Path(static_dir) if static_dir else None
    if not root or not (root / "index.html").is_file():
        return
    root = root.resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith("api/"):
            raise HTTPException(status_code=404)
        target = (root / path).resolve()
        if path and target.is_file() and target.is_relative_to(root):
            return FileResponse(target)
        if "." in path.rsplit("/", 1)[-1]:  # a missing asset, not an app route
            raise HTTPException(status_code=404)
        return FileResponse(root / "index.html")


_mount_frontend(get_settings().static_dir)
