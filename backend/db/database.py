"""SQLAlchemy engine, session factory, and safe fallback helpers for AgriBalance."""

from __future__ import annotations

from collections import deque
from datetime import datetime, timezone
import os
from pathlib import Path
from typing import Any, Deque, Dict, List, Optional

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(ROOT_DIR / ".env")

DEFAULT_DATABASE_URL = (
    "postgresql+psycopg2://agribalance:agribalance@127.0.0.1:5433/agribalance"
)
DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL)


class Base(DeclarativeBase):
    """SQLAlchemy declarative base for AgriBalance ORM models."""


def _build_engine(url: str):
    connect_args: Dict[str, Any] = {}
    if url.startswith("postgresql"):
        connect_args = {"connect_timeout": 2}
    return create_engine(
        url,
        pool_pre_ping=True,
        connect_args=connect_args,
        future=True,
    )


engine = _build_engine(DATABASE_URL)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


def _get_session() -> Session:
    """Create a session bound to the current module engine (supports test overrides)."""
    return Session(bind=engine, autoflush=False, autocommit=False)

# Graceful in-memory fallback buffers when PostgreSQL container is stopped
_MEMORY_OPTIMIZATION_RUNS: Deque[Dict[str, Any]] = deque(maxlen=50)
_MEMORY_SENSOR_LOGS: Deque[Dict[str, Any]] = deque(maxlen=50)
_MEMORY_SEQ_ID = 0


def is_db_available() -> bool:
    """Return True when PostgreSQL responds cleanly to a quick health ping."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


def init_db_and_seed(crops_data: List[Dict[str, Any]]) -> bool:
    """Create tables if missing and seed crops from crops.json when empty.

    Returns True if PostgreSQL initialization succeeded, False if falling back offline.
    """
    from db.models import Crop  # noqa: WPS433

    try:
        Base.metadata.create_all(bind=engine)
        with _get_session() as session:
            existing_count = session.query(Crop).count()
            if existing_count == 0:
                for row in crops_data:
                    session.add(
                        Crop(
                            id=row["id"],
                            name=row["name"],
                            local_name=row.get("local_name", row["name"]),
                            season=row.get("season", "Kharif"),
                            water_req_mm=float(row["water_req_mm"]),
                            cost_per_acre_inr=float(row["cost_per_acre_inr"]),
                            machinery_cost_per_acre_inr=float(
                                row.get("machinery_cost_per_acre_inr", row["cost_per_acre_inr"] * 0.25)
                            ),
                            expected_yield_qtl_per_acre=float(row["expected_yield_qtl_per_acre"]),
                            market_price_per_qtl_inr=float(row["market_price_per_qtl_inr"]),
                            tractor_hours_per_acre=float(row["tractor_hours_per_acre"]),
                            is_drought_resistant=bool(row.get("is_drought_resistant", False)),
                            green_water_share=float(row["green_water_share"]),
                            fao56_kc_mid=float(row.get("fao56_kc_mid", 1.1)),
                            notes=row.get("notes", ""),
                        )
                    )
                session.commit()
        return True
    except Exception:
        return False


def fetch_crops_from_db() -> Optional[List[Dict[str, Any]]]:
    """Read crops from PostgreSQL when available, or return None for JSON fallback."""
    from db.models import Crop

    try:
        with _get_session() as session:
            rows = session.query(Crop).all()
            if not rows:
                return None
            return [
                {
                    "id": r.id,
                    "name": r.name,
                    "local_name": r.local_name,
                    "season": r.season,
                    "water_req_mm": r.water_req_mm,
                    "cost_per_acre_inr": r.cost_per_acre_inr,
                    "machinery_cost_per_acre_inr": r.machinery_cost_per_acre_inr,
                    "expected_yield_qtl_per_acre": r.expected_yield_qtl_per_acre,
                    "market_price_per_qtl_inr": r.market_price_per_qtl_inr,
                    "tractor_hours_per_acre": r.tractor_hours_per_acre,
                    "is_drought_resistant": r.is_drought_resistant,
                    "green_water_share": r.green_water_share,
                    "fao56_kc_mid": r.fao56_kc_mid,
                    "notes": r.notes,
                }
                for r in rows
            ]
    except Exception:
        return None


def record_optimization_run(
    land_acres: float,
    water_mm_ac: float,
    budget_inr: float,
    weather_scenario: str,
    unmet_needs_pct: float,
    expected_profit_inr: float,
    result_json: Dict[str, Any],
) -> Optional[int]:
    """Persist an optimization run to PostgreSQL, falling back to in-memory buffer."""
    global _MEMORY_SEQ_ID
    from db.models import OptimizationRun

    now = datetime.now(timezone.utc)
    try:
        with _get_session() as session:
            run = OptimizationRun(
                timestamp=now,
                land_acres=float(land_acres),
                water_mm_ac=float(water_mm_ac),
                budget_inr=float(budget_inr),
                weather_scenario=weather_scenario,
                unmet_needs_pct=float(unmet_needs_pct),
                expected_profit_inr=float(expected_profit_inr),
                result_json=result_json,
            )
            session.add(run)
            session.commit()
            session.refresh(run)
            return int(run.id)
    except Exception:
        _MEMORY_SEQ_ID += 1
        _MEMORY_OPTIMIZATION_RUNS.appendleft(
            {
                "id": _MEMORY_SEQ_ID,
                "timestamp": now.isoformat(),
                "land_acres": float(land_acres),
                "water_mm_ac": float(water_mm_ac),
                "budget_inr": float(budget_inr),
                "weather_scenario": weather_scenario,
                "unmet_needs_pct": float(unmet_needs_pct),
                "expected_profit_inr": float(expected_profit_inr),
                "result_json": result_json,
            }
        )
        return _MEMORY_SEQ_ID


def record_sensor_log(
    sensor_id: str,
    location: str,
    alert_level: str,
    soil_moisture_pct: float,
    baseline_moisture_pct: float,
    soil_temp_c: float,
    severity_factor: float,
    message: str,
    crop_deltas: List[Dict[str, Any]],
) -> Optional[int]:
    """Persist an ESP32 telemetry spike log to PostgreSQL or in-memory fallback."""
    global _MEMORY_SEQ_ID
    from db.models import SensorLog

    now = datetime.now(timezone.utc)
    try:
        with _get_session() as session:
            log = SensorLog(
                timestamp=now,
                sensor_id=sensor_id,
                location=location,
                alert_level=alert_level,
                soil_moisture_pct=float(soil_moisture_pct),
                baseline_moisture_pct=float(baseline_moisture_pct),
                soil_temp_c=float(soil_temp_c),
                severity_factor=float(severity_factor),
                message=message,
                crop_deltas_json=crop_deltas,
            )
            session.add(log)
            session.commit()
            session.refresh(log)
            return int(log.id)
    except Exception:
        _MEMORY_SEQ_ID += 1
        _MEMORY_SENSOR_LOGS.appendleft(
            {
                "id": _MEMORY_SEQ_ID,
                "timestamp": now.isoformat(),
                "sensor_id": sensor_id,
                "alert_level": alert_level,
                "soil_moisture_pct": float(soil_moisture_pct),
                "soil_temp_c": float(soil_temp_c),
                "crop_deltas": crop_deltas,
            }
        )
        return _MEMORY_SEQ_ID


def fetch_recent_optimization_runs(limit: int = 10) -> Dict[str, Any]:
    """Return the last N saved optimization runs from PostgreSQL or in-memory fallback."""
    from db.models import OptimizationRun

    safe_limit = max(1, min(50, int(limit)))
    try:
        with _get_session() as session:
            rows = (
                session.query(OptimizationRun)
                .order_by(OptimizationRun.id.desc())
                .limit(safe_limit)
                .all()
            )
            runs = [
                {
                    "id": r.id,
                    "timestamp": r.timestamp.isoformat() if r.timestamp else None,
                    "land_acres": r.land_acres,
                    "water_mm_ac": r.water_mm_ac,
                    "budget_inr": r.budget_inr,
                    "weather_scenario": r.weather_scenario,
                    "unmet_needs_pct": r.unmet_needs_pct,
                    "expected_profit_inr": r.expected_profit_inr,
                    "result_json": r.result_json,
                }
                for r in rows
            ]
            return {"source": "postgres", "count": len(runs), "runs": runs}
    except Exception:
        runs = list(_MEMORY_OPTIMIZATION_RUNS)[:safe_limit]
        return {"source": "in_memory_fallback", "count": len(runs), "runs": runs}
