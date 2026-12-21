"""FastAPI application for AgriBalance (Nexathon 2026 PS-14)."""

from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Annotated, Any, Dict, List, Literal, Optional

from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import AliasChoices, BaseModel, ConfigDict, Field, field_validator

from db.database import (
    fetch_recent_optimization_runs,
    init_db_and_seed,
    is_db_available,
    record_optimization_run,
    record_sensor_log,
)
from services.optimizer import load_crops, load_crops_from_json, run_optimization
from services.weather import get_weather_forecast, search_locations


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Auto-create PostgreSQL tables and seed crops on startup (safe fallback if DB offline)."""
    init_db_and_seed(load_crops_from_json())
    yield


app = FastAPI(
    title="AgriBalance API",
    description="Smart Kheti & Resource Optimiser for Indore, Madhya Pradesh (Nexathon 2026 PS-14)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class OptimizeRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    total_land_acres: float = Field(
        5.0,
        gt=0.0,
        le=1000.0,
        validation_alias=AliasChoices("total_land_acres", "land_acres"),
    )
    available_water_mm_acres: float = Field(
        1800.0,
        ge=0.0,
        validation_alias=AliasChoices("available_water_mm_acres", "water_mm_ac"),
    )
    available_water_liters: Optional[float] = Field(None, ge=0.0)
    total_budget_inr: float = Field(
        75000.0,
        ge=0.0,
        validation_alias=AliasChoices("total_budget_inr", "budget_inr"),
    )
    max_tractor_hours: Optional[float] = Field(28.0, ge=0.0)
    selected_crops: Optional[List[str]] = None
    no_till: bool = False
    drip_irrigation: bool = False
    cuma_pooling: bool = False
    index_insurance: bool = False
    priority: float = Field(0.35, ge=0.0, le=1.0)
    crowding_pct: float = Field(30.0, ge=0.0, le=100.0)
    max_crop_share_pct: float = Field(40.0, ge=20.0, le=100.0)
    season_mode: Literal["sequential", "kharif", "rabi", "combined"] = "sequential"
    crop_crowding_map: Optional[Dict[str, float]] = None
    weather_scenario: Literal["normal", "drought", "heavy"] = "normal"
    lat: Optional[float] = Field(None, ge=-90.0, le=90.0)
    lon: Optional[float] = Field(None, ge=-180.0, le=180.0)
    location_name: Optional[str] = Field(None, max_length=160)

    @field_validator("selected_crops")
    @classmethod
    def validate_selected_crops(cls, value: Optional[List[str]]) -> Optional[List[str]]:
        if value is not None and len(value) == 0:
            raise ValueError("selected_crops cannot be an empty list; omit or select at least 1 crop.")
        return value


class SensorTelemetryRequest(OptimizeRequest):
    sensor_id: str = "INDORE-SOIL-NODE-04"
    soil_moisture_pct: float = Field(18.5, ge=0.0, le=100.0)
    baseline_moisture_pct: float = Field(46.0, ge=0.0, le=100.0)
    soil_temp_c: float = Field(34.6, ge=-10.0, le=70.0)


@app.get("/api/health")
def health_check() -> Dict[str, str]:
    db_state = "postgres" if is_db_available() else "fallback"
    return {"status": "ok", "service": "AgriBalance API", "database": db_state}


@app.get("/api/crops")
def get_crops() -> Dict[str, Any]:
    crops = load_crops()
    return {
        "region": "Indore, Madhya Pradesh",
        "count": len(crops),
        "crops": crops,
    }


@app.get("/api/history")
def history_endpoint(limit: Annotated[int, Query(ge=1, le=50)] = 10) -> Dict[str, Any]:
    """Return the last N saved optimization runs from PostgreSQL (or in-memory fallback)."""
    return fetch_recent_optimization_runs(limit=limit)


@app.get("/api/geocode")
def geocode_endpoint(
    q: Annotated[str, Query(min_length=1, max_length=100, description="City, district, or village search query")],
    count: Annotated[int, Query(ge=1, le=10)] = 5,
) -> Dict[str, Any]:
    return search_locations(query=q, count=count)


@app.get("/api/weather")
def weather_endpoint(
    scenario: Literal["normal", "drought", "heavy"] = Query(
        "normal", description="Weather scenario: normal, drought, or heavy"
    ),
    lat: Optional[float] = Query(None, ge=-90.0, le=90.0, description="Optional latitude"),
    lon: Optional[float] = Query(None, ge=-180.0, le=180.0, description="Optional longitude"),
    location_name: Optional[str] = Query(None, max_length=160, description="Optional display location name"),
    refresh: bool = Query(False, description="Force fresh Open-Meteo API fetch"),
) -> Dict[str, Any]:
    return get_weather_forecast(
        scenario=scenario,
        lat=lat,
        lon=lon,
        location_name=location_name,
        force_refresh=refresh,
    )


@app.post("/api/optimize")
def optimize_endpoint(payload: OptimizeRequest) -> Dict[str, Any]:
    result = run_optimization(
        total_land_acres=payload.total_land_acres,
        available_water_mm_acres=payload.available_water_mm_acres,
        available_water_liters=payload.available_water_liters,
        total_budget_inr=payload.total_budget_inr,
        max_tractor_hours=payload.max_tractor_hours,
        selected_crop_ids=payload.selected_crops,
        no_till=payload.no_till,
        drip_irrigation=payload.drip_irrigation,
        cuma_pooling=payload.cuma_pooling,
        index_insurance=payload.index_insurance,
        priority=payload.priority,
        crowding_pct=payload.crowding_pct,
        crop_crowding_map=payload.crop_crowding_map,
        weather_scenario_key=payload.weather_scenario,
        soil_moisture_penalty=0.0,
        max_crop_share_pct=payload.max_crop_share_pct,
        season_mode=payload.season_mode,
        lat=payload.lat,
        lon=payload.lon,
        location_name=payload.location_name,
    )
    active_key = "drought_tight" if payload.weather_scenario == "drought" else "normal"
    active_sc = result["scenarios"][active_key]
    record_optimization_run(
        land_acres=result["inputs"]["total_land_acres"],
        water_mm_ac=result["inputs"]["available_water_mm_acres"],
        budget_inr=result["inputs"]["total_budget_inr"],
        weather_scenario=payload.weather_scenario,
        unmet_needs_pct=active_sc["unmet_needs_pct"],
        expected_profit_inr=active_sc["expected_profit_inr"],
        result_json=result,
    )
    return result


@app.post("/api/sensor-telemetry")
def sensor_telemetry_endpoint(payload: SensorTelemetryRequest) -> Dict[str, Any]:
    """Simulate an IoT dry-soil moisture spike and immediately replan crop allocation."""
    before_plan = run_optimization(
        total_land_acres=payload.total_land_acres,
        available_water_mm_acres=payload.available_water_mm_acres,
        available_water_liters=payload.available_water_liters,
        total_budget_inr=payload.total_budget_inr,
        max_tractor_hours=payload.max_tractor_hours,
        selected_crop_ids=payload.selected_crops,
        no_till=payload.no_till,
        drip_irrigation=payload.drip_irrigation,
        cuma_pooling=payload.cuma_pooling,
        index_insurance=payload.index_insurance,
        priority=payload.priority,
        crowding_pct=payload.crowding_pct,
        crop_crowding_map=payload.crop_crowding_map,
        weather_scenario_key=payload.weather_scenario,
        soil_moisture_penalty=0.0,
        max_crop_share_pct=payload.max_crop_share_pct,
        season_mode=payload.season_mode,
        lat=payload.lat,
        lon=payload.lon,
        location_name=payload.location_name,
    )

    moisture_drop = max(0.0, payload.baseline_moisture_pct - payload.soil_moisture_pct)
    # Translate sharp soil moisture drop into higher immediate irrigation stress & reduced available moisture
    severity = min(0.45, max(0.15, moisture_drop / 100.0 + 0.05))
    stressed_water_mm_acres = payload.available_water_mm_acres * (1.0 - min(0.28, severity * 0.7))
    stressed_water_liters = (
        payload.available_water_liters * (1.0 - min(0.28, severity * 0.7))
        if payload.available_water_liters is not None
        else None
    )

    replanned = run_optimization(
        total_land_acres=payload.total_land_acres,
        available_water_mm_acres=stressed_water_mm_acres,
        available_water_liters=stressed_water_liters,
        total_budget_inr=payload.total_budget_inr,
        max_tractor_hours=payload.max_tractor_hours,
        selected_crop_ids=payload.selected_crops,
        no_till=payload.no_till,
        drip_irrigation=payload.drip_irrigation,
        cuma_pooling=payload.cuma_pooling,
        index_insurance=payload.index_insurance,
        priority=max(payload.priority, 0.55),
        crowding_pct=payload.crowding_pct,
        crop_crowding_map=payload.crop_crowding_map,
        weather_scenario_key=payload.weather_scenario,
        soil_moisture_penalty=severity,
        max_crop_share_pct=payload.max_crop_share_pct,
        season_mode=payload.season_mode,
        lat=payload.lat,
        lon=payload.lon,
        location_name=payload.location_name,
    )

    active_key = "drought_tight" if payload.weather_scenario == "drought" else "normal"
    before_active = before_plan["scenarios"][active_key]
    after_active = replanned["scenarios"][active_key]

    before_map = {
        row["crop_id"]: row["acres"]
        for row in before_active["crop_allocations"]
    }
    after_map = {
        row["crop_id"]: row["acres"]
        for row in after_active["crop_allocations"]
    }
    name_map = {
        row["crop_id"]: row["crop_name"]
        for row in after_active["crop_allocations"]
    }

    crop_deltas = []
    for cid, after_acres in after_map.items():
        before_acres = before_map.get(cid, 0.0)
        delta = round(after_acres - before_acres, 2)
        if abs(delta) >= 0.05 or after_acres > 0 or before_acres > 0:
            crop_deltas.append(
                {
                    "crop_id": cid,
                    "crop_name": name_map.get(cid, cid),
                    "before_acres": round(before_acres, 2),
                    "after_acres": round(after_acres, 2),
                    "delta_acres": delta,
                }
            )
    crop_deltas.sort(key=lambda item: abs(item["delta_acres"]), reverse=True)

    loc_short = (
        payload.location_name.split(",")[0].strip()
        if payload.location_name and payload.location_name.strip()
        else "Indore"
    )
    telemetry_payload = {
        "sensor_id": payload.sensor_id,
        "location": f"{loc_short} Field Plot A (Black Cotton Soil)",
        "alert_level": "CRITICAL_DRY_SPIKE" if payload.soil_moisture_pct < 25.0 else "MODERATE_DRY_STRESS",
        "soil_moisture_pct": round(payload.soil_moisture_pct, 1),
        "baseline_moisture_pct": round(payload.baseline_moisture_pct, 1),
        "moisture_drop_pct": round(moisture_drop, 1),
        "soil_temp_c": round(payload.soil_temp_c, 1),
        "severity_factor": round(severity, 2),
        "triggered_at": datetime.now(timezone.utc).isoformat(),
        "message": (
            f"Dry-soil spike detected at {payload.sensor_id}: moisture fell from "
            f"{payload.baseline_moisture_pct:.1f}% to {payload.soil_moisture_pct:.1f}% "
            f"(soil temp {payload.soil_temp_c:.1f}°C). Live PuLP replanning shifted acres toward water-resilient crops."
        ),
    }

    record_sensor_log(
        sensor_id=telemetry_payload["sensor_id"],
        location=telemetry_payload["location"],
        alert_level=telemetry_payload["alert_level"],
        soil_moisture_pct=telemetry_payload["soil_moisture_pct"],
        baseline_moisture_pct=telemetry_payload["baseline_moisture_pct"],
        soil_temp_c=telemetry_payload["soil_temp_c"],
        severity_factor=telemetry_payload["severity_factor"],
        message=telemetry_payload["message"],
        crop_deltas=crop_deltas,
    )

    return {
        "telemetry": telemetry_payload,
        "before_summary": {
            "expected_profit_inr": before_active["expected_profit_inr"],
            "blue_water_mm_acres": before_active["blue_water_mm_acres"],
            "unmet_needs_pct": before_active["unmet_needs_pct"],
        },
        "crop_deltas": crop_deltas,
        "optimization": replanned,
    }
