"""Persistence model. All timestamps are stored as naive UTC."""

from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import JSON, Date, DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


class Farm(Base):
    __tablename__ = "farms"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    region: Mapped[str] = mapped_column(String(120))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    elevation_m: Mapped[float] = mapped_column(Float)
    timezone: Mapped[str] = mapped_column(String(64), default="Asia/Almaty")
    is_demo: Mapped[bool] = mapped_column(default=False)
    fields: Mapped[list[Field]] = relationship(back_populates="farm", order_by="Field.code")


class Field(Base):
    __tablename__ = "fields"
    id: Mapped[int] = mapped_column(primary_key=True)
    farm_id: Mapped[int] = mapped_column(ForeignKey("farms.id"))
    code: Mapped[str] = mapped_column(String(16), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    crop: Mapped[str] = mapped_column(String(32))
    soil: Mapped[str] = mapped_column(String(32))
    area_ha: Mapped[float] = mapped_column(Float)
    irrigation_method: Mapped[str] = mapped_column(String(32))
    planting_date: Mapped[date] = mapped_column(Date)
    flow_rate_m3h: Mapped[float | None] = mapped_column(Float, nullable=True)
    daily_water_budget_m3: Mapped[float | None] = mapped_column(Float, nullable=True)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    farm: Mapped[Farm] = relationship(back_populates="fields")
    sensors: Mapped[list[Sensor]] = relationship(back_populates="field", order_by="Sensor.code")


class WeatherHour(Base):
    __tablename__ = "weather_hours"
    id: Mapped[int] = mapped_column(primary_key=True)
    farm_id: Mapped[int] = mapped_column(ForeignKey("farms.id"))
    ts: Mapped[datetime] = mapped_column(DateTime)
    temperature: Mapped[float] = mapped_column(Float)  # °C
    humidity: Mapped[float] = mapped_column(Float)  # %
    wind_speed: Mapped[float] = mapped_column(Float)  # m/s at 2 m
    wind_direction: Mapped[float] = mapped_column(Float)  # degrees
    precipitation: Mapped[float] = mapped_column(Float)  # mm
    solar_radiation: Mapped[float] = mapped_column(Float)  # W/m²
    source: Mapped[str] = mapped_column(String(32))
    is_forecast: Mapped[bool] = mapped_column(default=False)
    __table_args__ = (Index("ix_weather_farm_ts", "farm_id", "ts", unique=True),)


class Sensor(Base):
    __tablename__ = "sensors"
    id: Mapped[int] = mapped_column(primary_key=True)
    field_id: Mapped[int] = mapped_column(ForeignKey("fields.id"))
    code: Mapped[str] = mapped_column(String(32), unique=True)
    kind: Mapped[str] = mapped_column(String(32), default="soil_moisture")
    depth_cm: Mapped[int] = mapped_column(Integer)
    battery_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    signal_dbm: Mapped[float | None] = mapped_column(Float, nullable=True)
    installed_at: Mapped[datetime] = mapped_column(DateTime)
    field: Mapped[Field] = relationship(back_populates="sensors")


class SensorReading(Base):
    __tablename__ = "sensor_readings"
    id: Mapped[int] = mapped_column(primary_key=True)
    sensor_id: Mapped[int] = mapped_column(ForeignKey("sensors.id"))
    ts: Mapped[datetime] = mapped_column(DateTime)
    value: Mapped[float] = mapped_column(Float)  # volumetric water content, %
    __table_args__ = (Index("ix_reading_sensor_ts", "sensor_id", "ts"),)


class IrrigationEvent(Base):
    __tablename__ = "irrigation_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    field_id: Mapped[int] = mapped_column(ForeignKey("fields.id"))
    start: Mapped[datetime] = mapped_column(DateTime)
    end: Mapped[datetime] = mapped_column(DateTime)
    volume_m3: Mapped[float] = mapped_column(Float)
    source: Mapped[str] = mapped_column(String(32), default="flow_meter")
    __table_args__ = (Index("ix_irrigation_field_start", "field_id", "start"),)


class ActivityLog(Base):
    __tablename__ = "activity_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    ts: Mapped[datetime] = mapped_column(DateTime)
    level: Mapped[str] = mapped_column(String(16))  # info | warning | critical
    category: Mapped[str] = mapped_column(String(32))  # irrigation | sensor | weather | system | ai
    field_id: Mapped[int | None] = mapped_column(ForeignKey("fields.id"), nullable=True)
    # Machine-readable event code + parameters; the UI localises the message.
    code: Mapped[str] = mapped_column(String(48))
    params: Mapped[dict] = mapped_column(JSON, default=dict)


class ProviderStatus(Base):
    """Last result of talking to an external provider (weather)."""

    __tablename__ = "provider_status"
    id: Mapped[int] = mapped_column(primary_key=True)
    provider: Mapped[str] = mapped_column(String(32), unique=True)
    last_attempt: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    last_success: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    last_error: Mapped[str | None] = mapped_column(Text, nullable=True)
