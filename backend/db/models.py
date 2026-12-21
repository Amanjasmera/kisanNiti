"""SQLAlchemy ORM models for AgriBalance PostgreSQL database."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from db.database import Base


class Crop(Base):
    __tablename__ = "crops"

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    local_name: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    season: Mapped[str] = mapped_column(String(32), nullable=False, default="Kharif")
    water_req_mm: Mapped[float] = mapped_column(Float, nullable=False)
    cost_per_acre_inr: Mapped[float] = mapped_column(Float, nullable=False)
    machinery_cost_per_acre_inr: Mapped[float] = mapped_column(Float, nullable=False, default=3500.0)
    expected_yield_qtl_per_acre: Mapped[float] = mapped_column(Float, nullable=False)
    market_price_per_qtl_inr: Mapped[float] = mapped_column(Float, nullable=False)
    tractor_hours_per_acre: Mapped[float] = mapped_column(Float, nullable=False)
    is_drought_resistant: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    green_water_share: Mapped[float] = mapped_column(Float, nullable=False)
    fao56_kc_mid: Mapped[float] = mapped_column(Float, nullable=False, default=1.1)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")


class OptimizationRun(Base):
    __tablename__ = "optimization_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    land_acres: Mapped[float] = mapped_column(Float, nullable=False)
    water_mm_ac: Mapped[float] = mapped_column(Float, nullable=False)
    budget_inr: Mapped[float] = mapped_column(Float, nullable=False)
    weather_scenario: Mapped[str] = mapped_column(String(32), nullable=False)
    unmet_needs_pct: Mapped[float] = mapped_column(Float, nullable=False)
    expected_profit_inr: Mapped[float] = mapped_column(Float, nullable=False)
    result_json: Mapped[dict] = mapped_column(JSON, nullable=False)


class SensorLog(Base):
    __tablename__ = "sensor_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    sensor_id: Mapped[str] = mapped_column(String(64), nullable=False)
    location: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    alert_level: Mapped[str] = mapped_column(String(40), nullable=False)
    soil_moisture_pct: Mapped[float] = mapped_column(Float, nullable=False)
    baseline_moisture_pct: Mapped[float] = mapped_column(Float, nullable=False)
    soil_temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    severity_factor: Mapped[float] = mapped_column(Float, nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False, default="")
    crop_deltas_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)

