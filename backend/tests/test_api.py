"""Verification tests for AgriBalance backend services, FAO-56 water balance, and edge cases."""

from __future__ import annotations

from pathlib import Path
import sys

from pydantic import ValidationError

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import (  # noqa: E402
    OptimizeRequest,
    SensorTelemetryRequest,
    geocode_endpoint,
    get_crops,
    health_check,
    history_endpoint,
    optimize_endpoint,
    sensor_telemetry_endpoint,
    weather_endpoint,
)
from db import database as db_module  # noqa: E402
from services.optimizer import load_crops, load_crops_from_json  # noqa: E402
from services.water_balance import (  # noqa: E402
    compute_crop_water_split,
    compute_fao56_reference_et0,
)


def test_health_and_crops() -> None:
    assert health_check()["status"] == "ok"
    body = get_crops()
    assert body["count"] == 6
    names = {c["id"] for c in body["crops"]}
    assert names == {"wheat", "rice", "soybean", "maize", "jowar", "chickpea"}
    for crop in body["crops"]:
        assert 0.0 <= crop["green_water_share"] <= 1.0
        assert crop["water_req_mm"] > 0
        assert crop["cost_per_acre_inr"] > 0


def test_fao56_water_balance_helper() -> None:
    et0 = compute_fao56_reference_et0(
        tmax=31.0, tmin=18.0, rhmax=75.0, rhmin=35.0, srad_mj=18.5, wind_kmh=10.0, doy=180
    )
    assert et0 > 1.5
    # Verify offline/corrupted fallback does not crash
    et0_fallback = compute_fao56_reference_et0(
        tmax=30.0, tmin=20.0, rhmax=float("nan"), rhmin=float("nan"), srad_mj=16.0, wind_kmh=0.0, doy=100
    )
    assert et0_fallback >= 1.5

    normal_split = compute_crop_water_split(480.0, 0.22, no_till=False, drip_irrigation=False)
    smart_split = compute_crop_water_split(480.0, 0.22, no_till=True, drip_irrigation=True)
    assert smart_split["blue_water_mm"] < normal_split["blue_water_mm"]
    assert smart_split["green_water_mm"] > 0


def test_weather_scenarios_and_confidence() -> None:
    for scenario, expected_mult in [("normal", 1.0), ("drought", 0.7), ("heavy", 1.4)]:
        body = weather_endpoint(scenario=scenario, lat=None, lon=None, location_name=None, refresh=False)
        assert body["scenario"]["key"] == scenario
        assert body["scenario"]["rain_multiplier"] == expected_mult
        assert body["uncertainty"]["confidence"] in {"Low", "Medium", "High"}
        assert body["metrics"]["pyfao56_et0_daily_mm"] > 0


def test_dynamic_location_weather_geocode_and_optimize() -> None:
    indore_w = weather_endpoint(scenario="normal", lat=None, lon=None, location_name=None, refresh=False)
    bhopal_w = weather_endpoint(
        scenario="normal",
        lat=23.2599,
        lon=77.4126,
        location_name="Bhopal, Madhya Pradesh",
        refresh=False,
    )
    assert indore_w["coordinates"]["lat"] == 22.7196
    assert bhopal_w["coordinates"]["lat"] == 23.2599
    assert bhopal_w["coordinates"]["lon"] == 77.4126
    assert "Bhopal" in bhopal_w["location"]

    geo = geocode_endpoint(q="Bhopal", count=5)
    assert geo["query"] == "Bhopal"
    assert len(geo["results"]) >= 1
    first = geo["results"][0]
    assert {"name", "admin1", "country", "latitude", "longitude", "label"}.issubset(first.keys())

    opt_bhopal = optimize_endpoint(
        OptimizeRequest(
            total_land_acres=5.0,
            available_water_mm_acres=1800.0,
            total_budget_inr=100000.0,
            lat=23.2599,
            lon=77.4126,
            location_name="Bhopal, MP",
        )
    )
    assert opt_bhopal["weather"]["coordinates"]["lat"] == 23.2599
    assert opt_bhopal["inputs"]["climate_et0_factor"] > 0
    assert "Bhopal" in opt_bhopal["explanation"]["headline"]


def test_optimize_labels_and_comparison_summary() -> None:
    base_req = OptimizeRequest(
        total_land_acres=5.0,
        available_water_mm_acres=1400.0,
        total_budget_inr=65000.0,
        max_tractor_hours=25.0,
        no_till=False,
        drip_irrigation=False,
        cuma_pooling=False,
        index_insurance=False,
        priority=0.25,
        crowding_pct=25.0,
        weather_scenario="normal",
    )
    data1 = optimize_endpoint(base_req)
    assert len(data1["comparison"]) == 3
    assert [item["name"] for item in data1["comparison"]] == [
        "Fixed Baseline (Equal Split)",
        "Normal Weather + Standard Budget",
        "Drought + Tight Budget",
    ]
    assert [item["short_label"] for item in data1["comparison"]] == [
        "Fixed Baseline",
        "Normal + Standard",
        "Drought + Tight",
    ]

    summary = data1["comparison_summary"]
    assert set(summary.keys()) == {
        "water_saved_vs_baseline_mm_ac",
        "extra_profit_vs_baseline_inr",
        "unmet_needs_reduction_pct",
    }

    for sc in data1["comparison"]:
        rb = sc["resource_breakdown"]
        assert set(rb.keys()) == {
            "tractor_hours_used",
            "fertilizer_kg_estimated",
            "seed_cost_inr",
        }
        assert rb["tractor_hours_used"] == sc["tractor_hours_used"]
        assert rb["fertilizer_kg_estimated"] > 0
        assert rb["seed_cost_inr"] > 0

    smart_req = OptimizeRequest(
        total_land_acres=5.0,
        available_water_mm_acres=1400.0,
        total_budget_inr=65000.0,
        max_tractor_hours=25.0,
        no_till=True,
        drip_irrigation=True,
        cuma_pooling=True,
        index_insurance=True,
        priority=0.25,
        crowding_pct=25.0,
        weather_scenario="normal",
    )
    data2 = optimize_endpoint(smart_req)
    assert data2["scenarios"]["normal"]["machinery_saved_inr"] > 0
    assert (
        data2["scenarios"]["drought_tight"]["expected_profit_inr"]
        >= data1["scenarios"]["drought_tight"]["expected_profit_inr"]
    )


def test_tight_drought_and_high_crowding() -> None:
    """5 acres, Rs 1,00,000 budget, tight drought water + high crowding."""
    tight_req = OptimizeRequest(
        total_land_acres=5.0,
        available_water_mm_acres=600.0,
        total_budget_inr=100000.0,
        max_tractor_hours=30.0,
        priority=0.45,
        crowding_pct=85.0,
        weather_scenario="drought",
    )
    res = optimize_endpoint(tight_req)
    baseline = res["scenarios"]["baseline"]
    normal = res["scenarios"]["normal"]
    drought_tight = res["scenarios"]["drought_tight"]

    assert drought_tight["name"] == "Drought + Tight Budget"
    assert drought_tight["short_label"] == "Drought + Tight"
    assert baseline["unmet_needs_pct"] > 30.0
    assert normal["unmet_needs_pct"] < baseline["unmet_needs_pct"]
    assert drought_tight["unmet_needs_pct"] < baseline["unmet_needs_pct"]
    assert res["comparison_summary"]["unmet_needs_reduction_pct"] > 0
    assert res["explanation"]["market_saturation_warning"]
    assert res["explanation"]["fallow_land_note"]


def test_max_crop_share_and_season_modes() -> None:
    """Ensure default 40% max crop share prevents 100% Chickpea monoculture & all shifted crops show."""
    normal_preset = optimize_endpoint(
        OptimizeRequest(
            total_land_acres=5.0,
            available_water_mm_acres=1800.0,
            total_budget_inr=100000.0,
            max_tractor_hours=30.0,
            priority=0.30,
            crowding_pct=20.0,
            max_crop_share_pct=40.0,
            season_mode="sequential",
            weather_scenario="normal",
        )
    )
    normal = normal_preset["scenarios"]["normal"]
    kharif_crops = {
        c["crop_id"]: c["acres"]
        for c in normal["crop_allocations"]
        if c["season"] == "Kharif" and c["acres"] > 0.01
    }
    assert len(kharif_crops) >= 3
    assert all(ac <= 2.01 for ac in kharif_crops.values())

    # Every changed crop (including Jowar) must appear in crop_shift_summary
    shift_ids = {row["crop_id"] for row in normal_preset["explanation"]["crop_shift_summary"]}
    assert "jowar" in shift_ids

    # Kharif-only & Rabi-only season modes
    kharif_only = optimize_endpoint(
        OptimizeRequest(
            total_land_acres=5.0,
            available_water_mm_acres=1500.0,
            total_budget_inr=100000.0,
            season_mode="kharif",
            max_crop_share_pct=40.0,
        )
    )
    assert kharif_only["scenarios"]["normal"]["allocated_land_acres"] <= 5.01
    assert all(
        c["season"] == "Kharif"
        for c in kharif_only["scenarios"]["normal"]["crop_allocations"]
    )


def test_zero_resource_edge_cases_and_validation() -> None:
    """0 water or 0 budget must gracefully return 0 ac planted, 100% fallow, and Hinglish message."""
    for req_kwargs in [
        {"land_acres": 5.0, "water_mm_ac": 0.0, "budget_inr": 100000.0},
        {"land_acres": 5.0, "water_mm_ac": 1800.0, "budget_inr": 0.0},
    ]:
        res = optimize_endpoint(OptimizeRequest(**req_kwargs))
        normal = res["scenarios"]["normal"]
        drought_tight = res["scenarios"]["drought_tight"]
        assert normal["allocated_land_acres"] == 0.0
        assert normal["fallow_land_acres"] == 5.0
        assert normal["unmet_needs_pct"] == 100.0
        assert drought_tight["allocated_land_acres"] == 0.0
        assert "fallow" in res["explanation"]["hinglish_summary"].lower()

    # Strict Pydantic validation checks
    for bad_payload in [
        {"total_land_acres": 0.0},
        {"total_land_acres": -2.0},
        {"available_water_mm_acres": -100.0},
        {"total_budget_inr": -500.0},
        {"crowding_pct": 120.0},
        {"crowding_pct": -5.0},
    ]:
        try:
            OptimizeRequest(**bad_payload)
            raise AssertionError(f"Expected ValidationError for {bad_payload}")
        except ValidationError:
            pass


def test_sensor_telemetry_replanning() -> None:
    data = sensor_telemetry_endpoint(
        SensorTelemetryRequest(
            total_land_acres=5.0,
            available_water_mm_acres=1600.0,
            total_budget_inr=75000.0,
            max_tractor_hours=28.0,
            priority=0.2,
            crowding_pct=20.0,
            soil_moisture_pct=18.0,
            baseline_moisture_pct=46.0,
        )
    )
    assert data["telemetry"]["alert_level"] == "CRITICAL_DRY_SPIKE"
    assert len(data["crop_deltas"]) > 0
    assert data["optimization"]["inputs"]["soil_moisture_penalty"] > 0


def test_history_and_db_graceful_fallback() -> None:
    """Verify DB seeding, /api/history persistence, and graceful fallback when DB is stopped."""
    seeded = db_module.init_db_and_seed(load_crops_from_json())
    assert len(load_crops()) == 6

    optimize_endpoint(
        OptimizeRequest(
            total_land_acres=5.0,
            available_water_mm_acres=1200.0,
            total_budget_inr=90000.0,
            weather_scenario="drought",
        )
    )
    history = history_endpoint(limit=10)
    assert history["count"] >= 1
    assert history["count"] <= 10
    expected_source = "postgres" if seeded else "in_memory_fallback"
    assert history["source"] == expected_source
    latest = history["runs"][0]
    assert latest["land_acres"] == 5.0
    assert latest["weather_scenario"] == "drought"
    assert "scenarios" in latest["result_json"]

    # Simulate DB connection failure -> must fall back without raising
    original_engine = db_module.engine
    try:
        db_module.engine = db_module._build_engine(
            "postgresql+psycopg2://invalid:invalid@127.0.0.1:59999/none"
        )
        assert db_module.is_db_available() is False
        assert db_module.fetch_crops_from_db() is None
        assert len(load_crops()) == 6
        db_module.record_optimization_run(
            land_acres=3.0,
            water_mm_ac=700.0,
            budget_inr=50000.0,
            weather_scenario="normal",
            unmet_needs_pct=0.0,
            expected_profit_inr=95000.0,
            result_json={"fallback": True},
        )
        fallback_hist = db_module.fetch_recent_optimization_runs(limit=10)
        assert fallback_hist["source"] == "in_memory_fallback"
        assert fallback_hist["count"] >= 1
    finally:
        db_module.engine = original_engine


if __name__ == "__main__":
    test_health_and_crops()
    test_fao56_water_balance_helper()
    test_weather_scenarios_and_confidence()
    test_dynamic_location_weather_geocode_and_optimize()
    test_optimize_labels_and_comparison_summary()
    test_tight_drought_and_high_crowding()
    test_max_crop_share_and_season_modes()
    test_zero_resource_edge_cases_and_validation()
    test_sensor_telemetry_replanning()
    test_history_and_db_graceful_fallback()
    print("ALL_BACKEND_TESTS_PASSED")
