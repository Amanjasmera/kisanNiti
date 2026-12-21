"""PuLP linear programming crop allocation & resource optimizer for AgriBalance."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

import pulp

from db.database import fetch_crops_from_db
from services.water_balance import compute_crop_water_split
from services.weather import get_weather_forecast

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "crops.json"
LITERS_PER_MM_ACRE = 4046.86

# Regional herd-planting exposure: staple cash crops face stronger mandi price pressure when crowded.
HERD_EXPOSURE: Dict[str, float] = {
    "wheat": 0.95,
    "soybean": 1.00,
    "rice": 0.85,
    "maize": 0.50,
    "chickpea": 0.30,
    "jowar": 0.12,
}

# Total N+P+K nutrient dosage (kg/acre) & typical seed cost (INR/acre) for Indore crops.
CROP_NPK_KG_PER_ACRE: Dict[str, float] = {
    "wheat": 88.0,
    "rice": 87.0,
    "soybean": 48.0,
    "maize": 88.0,
    "jowar": 60.0,
    "chickpea": 36.0,
}

CROP_SEED_COST_PER_ACRE_INR: Dict[str, float] = {
    "wheat": 2200.0,
    "rice": 1800.0,
    "soybean": 3100.0,
    "maize": 2400.0,
    "jowar": 950.0,
    "chickpea": 2800.0,
}


def load_crops_from_json() -> List[Dict[str, Any]]:
    """Load the Indore synthetic crop dataset directly from JSON."""
    with DATA_PATH.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def load_crops() -> List[Dict[str, Any]]:
    """Load crops from PostgreSQL when available, falling back seamlessly to crops.json."""
    db_crops = fetch_crops_from_db()
    if db_crops:
        return db_crops
    return load_crops_from_json()


def _compute_crop_economics(
    crop: Dict[str, Any],
    weather_scenario: Dict[str, Any],
    no_till: bool,
    drip_irrigation: bool,
    cuma_pooling: bool,
    index_insurance: bool,
    crowding_pct: float,
    crop_crowding_map: Optional[Dict[str, float]] = None,
    soil_moisture_penalty: float = 0.0,
    climate_et0_factor: float = 1.0,
) -> Dict[str, Any]:
    """Compute effective per-acre water, cost, yield, price, and profit under scenario & toggles."""
    rain_mult = float(weather_scenario.get("rain_multiplier", 1.0))
    et0_mult = float(weather_scenario.get("et0_multiplier", 1.0)) * climate_et0_factor
    scenario_key = weather_scenario.get("key", "normal")

    # 1. FAO-56 adjusted Green (rain) vs Blue (irrigation) water calculations
    water_split = compute_crop_water_split(
        base_water_req_mm=float(crop["water_req_mm"]),
        green_water_share=float(crop["green_water_share"]),
        kc_mid=float(crop.get("fao56_kc_mid", 1.1)),
        rain_multiplier=rain_mult,
        et0_multiplier=et0_mult,
        no_till=no_till,
        drip_irrigation=drip_irrigation,
        soil_moisture_penalty=soil_moisture_penalty,
    )
    green_water_mm = water_split["green_water_mm"]
    blue_water_mm = water_split["blue_water_mm"]
    net_total_water_mm = water_split["total_water_mm"]

    # 2. Cost calculations (INR per acre)
    base_cost = float(crop["cost_per_acre_inr"])
    machinery_cost = float(crop.get("machinery_cost_per_acre_inr", base_cost * 0.25))
    # CUMA cooperative sharing reduces machinery/tractor cost by 20%
    machinery_saving = machinery_cost * 0.20 if cuma_pooling else 0.0
    # Drip maintenance slight operational overhead is offset by pumping energy savings; keep clean & transparent
    insurance_premium = (base_cost * 0.035) if index_insurance else 0.0
    effective_cost = base_cost - machinery_saving + insurance_premium

    # 3. Yield & drought stress (with optional Index Insurance Shield)
    base_yield = float(crop["expected_yield_qtl_per_acre"])
    is_drought_resistant = bool(crop.get("is_drought_resistant", False))
    yield_mult = 1.0
    insurance_payout = 0.0

    if scenario_key == "drought":
        # Non-drought-resistant crops lose 22% yield in drought; drought-resistant lose only 6%
        raw_loss_rate = 0.06 if is_drought_resistant else 0.22
        yield_mult = 1.0 - raw_loss_rate
    elif scenario_key == "heavy":
        # Heavy rainfall slightly boosts rainfed crops, minor waterlogging risk for chickpea
        yield_mult = 0.96 if crop["id"] == "chickpea" else 1.03

    # 4. Anti-Herd / Market Saturation price adjustment
    crop_crowd = (
        float(crop_crowding_map.get(crop["id"], crowding_pct))
        if crop_crowding_map
        else float(crowding_pct)
    )
    crop_crowd = min(100.0, max(0.0, crop_crowd))
    exposure = HERD_EXPOSURE.get(crop["id"], 0.5)
    price_discount_rate = 0.28 * (crop_crowd / 100.0) * exposure
    effective_price = float(crop["market_price_per_qtl_inr"]) * (1.0 - price_discount_rate)

    gross_revenue = base_yield * yield_mult * effective_price
    if scenario_key == "drought" and index_insurance:
        # Index Insurance Shield caps revenue drop in drought to at most 7%
        insured_floor = base_yield * 0.93 * effective_price
        if gross_revenue < insured_floor:
            insurance_payout = insured_floor - gross_revenue
            gross_revenue = insured_floor

    net_profit = gross_revenue - effective_cost
    tractor_hours = float(crop["tractor_hours_per_acre"]) * (0.90 if cuma_pooling else 1.0)

    return {
        "id": crop["id"],
        "name": crop["name"],
        "local_name": crop.get("local_name", crop["name"]),
        "season": crop.get("season", "Kharif"),
        "is_drought_resistant": is_drought_resistant,
        "green_water_mm_per_acre": round(green_water_mm, 2),
        "blue_water_mm_per_acre": round(blue_water_mm, 2),
        "total_water_mm_per_acre": round(net_total_water_mm, 2),
        "cost_per_acre_inr": round(effective_cost, 2),
        "machinery_saving_per_acre_inr": round(machinery_saving, 2),
        "insurance_premium_per_acre_inr": round(insurance_premium, 2),
        "insurance_payout_per_acre_inr": round(insurance_payout, 2),
        "effective_yield_qtl_per_acre": round(base_yield * yield_mult, 2),
        "effective_price_per_qtl_inr": round(effective_price, 2),
        "price_discount_pct": round(price_discount_rate * 100.0, 1),
        "gross_revenue_per_acre_inr": round(gross_revenue, 2),
        "net_profit_per_acre_inr": round(net_profit, 2),
        "tractor_hours_per_acre": round(tractor_hours, 2),
    }


def _build_scenario_metrics(
    allocations_acres: Dict[str, float],
    crop_econ: Dict[str, Dict[str, Any]],
    total_land_acres: float,
    available_water_mm_acres: float,
    total_budget_inr: float,
    max_tractor_hours: Optional[float],
    season_mode: str = "sequential",
    is_baseline: bool = False,
) -> Dict[str, Any]:
    """Aggregate water, budget, profit, unmet needs, and per-crop/per-season rows."""
    allocated_land = sum(allocations_acres.values())
    total_green_mm = 0.0
    total_blue_mm = 0.0
    total_cost = 0.0
    total_revenue = 0.0
    total_profit = 0.0
    total_tractor = 0.0
    total_fertilizer_kg = 0.0
    total_seed_cost_inr = 0.0
    total_insurance_payout = 0.0
    total_machinery_saved = 0.0

    season_stats: Dict[str, Dict[str, Any]] = {
        "Kharif": {"allocated_acres": 0.0, "blue_water_mm_acres": 0.0, "green_water_mm_acres": 0.0, "cost_inr": 0.0, "tractor_hours": 0.0, "crops": []},
        "Rabi": {"allocated_acres": 0.0, "blue_water_mm_acres": 0.0, "green_water_mm_acres": 0.0, "cost_inr": 0.0, "tractor_hours": 0.0, "crops": []},
    }

    is_sequential = season_mode == "sequential"
    gross_capacity_acres = (2.0 * total_land_acres) if is_sequential else total_land_acres

    crop_breakdown = []
    for cid, acres in allocations_acres.items():
        econ = crop_econ[cid]
        season = econ["season"]
        green = acres * econ["green_water_mm_per_acre"]
        blue = acres * econ["blue_water_mm_per_acre"]
        cost = acres * econ["cost_per_acre_inr"]
        rev = acres * econ["gross_revenue_per_acre_inr"]
        prof = acres * econ["net_profit_per_acre_inr"]
        trac = acres * econ["tractor_hours_per_acre"]
        fert_kg = acres * CROP_NPK_KG_PER_ACRE.get(cid, 60.0)
        seed_inr = acres * CROP_SEED_COST_PER_ACRE_INR.get(cid, 2200.0)

        total_green_mm += green
        total_blue_mm += blue
        total_cost += cost
        total_revenue += rev
        total_profit += prof
        total_tractor += trac
        total_fertilizer_kg += fert_kg
        total_seed_cost_inr += seed_inr
        total_insurance_payout += acres * econ["insurance_payout_per_acre_inr"]
        total_machinery_saved += acres * econ["machinery_saving_per_acre_inr"]

        if season in season_stats:
            season_stats[season]["allocated_acres"] += acres
            season_stats[season]["blue_water_mm_acres"] += blue
            season_stats[season]["green_water_mm_acres"] += green
            season_stats[season]["cost_inr"] += cost
            season_stats[season]["tractor_hours"] += trac
            if acres > 0.01:
                season_stats[season]["crops"].append({"crop_id": cid, "crop_name": econ["name"], "acres": round(acres, 2)})

        crop_breakdown.append(
            {
                "crop_id": cid,
                "crop_name": econ["name"],
                "local_name": econ["local_name"],
                "season": season,
                "is_drought_resistant": econ["is_drought_resistant"],
                "acres": round(acres, 2),
                "share_pct": round((acres / total_land_acres * 100.0) if total_land_acres > 0 else 0.0, 1),
                "green_water_mm_acres": round(green, 1),
                "blue_water_mm_acres": round(blue, 1),
                "total_water_mm_acres": round(green + blue, 1),
                "budget_inr": round(cost, 0),
                "expected_profit_inr": round(prof, 0),
                "tractor_hours": round(trac, 1),
                "effective_price_inr": round(econ["effective_price_per_qtl_inr"], 0),
                "price_discount_pct": econ["price_discount_pct"],
            }
        )

    crop_breakdown.sort(key=lambda item: item["acres"], reverse=True)
    total_water_mm = total_green_mm + total_blue_mm

    kharif_alloc = season_stats["Kharif"]["allocated_acres"]
    rabi_alloc = season_stats["Rabi"]["allocated_acres"]
    peak_seasonal_cost = (
        max(season_stats["Kharif"]["cost_inr"], season_stats["Rabi"]["cost_inr"])
        if is_sequential
        else total_cost
    )
    peak_seasonal_tractor = (
        max(season_stats["Kharif"]["tractor_hours"], season_stats["Rabi"]["tractor_hours"])
        if is_sequential
        else total_tractor
    )

    # Unmet needs calculation:
    # - Baseline plants equal shares per eligible season regardless of limits -> deficit % when demand exceeds supply.
    # - LP solutions obey hard constraints -> unmet needs (%) reflects cultivable capacity left fallow due to scarce water/budget/tractor.
    realizable_factor = 1.0
    if is_baseline:
        water_ratio = (
            min(1.0, available_water_mm_acres / total_blue_mm)
            if total_blue_mm > 0
            else 1.0
        )
        budget_ratio = (
            min(1.0, total_budget_inr / peak_seasonal_cost)
            if peak_seasonal_cost > 0
            else 1.0
        )
        tractor_ratio = (
            min(1.0, max_tractor_hours / peak_seasonal_tractor)
            if max_tractor_hours is not None and peak_seasonal_tractor > 0
            else 1.0
        )
        realizable_factor = min(water_ratio, budget_ratio, tractor_ratio)
        water_deficit_pct = round((1.0 - water_ratio) * 100.0, 1)
        budget_deficit_pct = round((1.0 - budget_ratio) * 100.0, 1)
        tractor_deficit_pct = round((1.0 - tractor_ratio) * 100.0, 1)
        unmet_needs_pct = round((1.0 - realizable_factor) * 100.0, 1)

        total_revenue = total_revenue * realizable_factor
        effective_annual_cost = (
            min(season_stats["Kharif"]["cost_inr"], total_budget_inr)
            + min(season_stats["Rabi"]["cost_inr"], total_budget_inr)
            if is_sequential
            else min(total_cost, total_budget_inr)
        )
        total_cost = effective_annual_cost
        peak_seasonal_cost = min(peak_seasonal_cost, total_budget_inr)
        total_profit = total_revenue - total_cost
    else:
        unplanted_capacity = max(0.0, gross_capacity_acres - allocated_land)
        unmet_needs_pct = round(
            (unplanted_capacity / gross_capacity_acres * 100.0) if gross_capacity_acres > 0 else 0.0,
            1,
        )
        water_deficit_pct = 0.0
        budget_deficit_pct = 0.0
        tractor_deficit_pct = 0.0

    # Physical land left idle all year (<= total_land_acres)
    max_season_planted = max(kharif_alloc, rabi_alloc) if is_sequential else allocated_land
    physical_fallow_acres = round(max(0.0, total_land_acres - max_season_planted), 2)
    seasonal_fallow_acres = round(max(0.0, gross_capacity_acres - allocated_land), 2)

    # Binding constraint check for clear explanations
    binding_limits = []
    if available_water_mm_acres <= 0 or (available_water_mm_acres > 0 and total_blue_mm >= available_water_mm_acres * 0.96):
        binding_limits.append("irrigation water")
    if total_budget_inr <= 0 or (total_budget_inr > 0 and peak_seasonal_cost >= total_budget_inr * 0.96):
        binding_limits.append("budget")
    if max_tractor_hours is not None and max_tractor_hours > 0 and peak_seasonal_tractor >= max_tractor_hours * 0.96:
        binding_limits.append("tractor hours")

    green_share_pct = round(
        (total_green_mm / total_water_mm * 100.0) if total_water_mm > 0 else 0.0, 1
    )
    blue_share_pct = round(100.0 - green_share_pct, 1) if total_water_mm > 0 else 0.0

    season_breakdown = {
        "kharif": {
            "allocated_acres": round(kharif_alloc, 2),
            "fallow_acres": round(max(0.0, total_land_acres - kharif_alloc), 2) if season_mode in ("sequential", "kharif") else 0.0,
            "blue_water_mm_acres": round(season_stats["Kharif"]["blue_water_mm_acres"], 1),
            "green_water_mm_acres": round(season_stats["Kharif"]["green_water_mm_acres"], 1),
            "cost_inr": round(season_stats["Kharif"]["cost_inr"], 0),
            "crops": season_stats["Kharif"]["crops"],
        },
        "rabi": {
            "allocated_acres": round(rabi_alloc, 2),
            "fallow_acres": round(max(0.0, total_land_acres - rabi_alloc), 2) if season_mode in ("sequential", "rabi") else 0.0,
            "blue_water_mm_acres": round(season_stats["Rabi"]["blue_water_mm_acres"], 1),
            "green_water_mm_acres": round(season_stats["Rabi"]["green_water_mm_acres"], 1),
            "cost_inr": round(season_stats["Rabi"]["cost_inr"], 0),
            "crops": season_stats["Rabi"]["crops"],
        },
    }

    return {
        "season_mode": season_mode,
        "physical_land_acres": round(total_land_acres, 2),
        "gross_capacity_acres": round(gross_capacity_acres, 2),
        "allocated_land_acres": round(allocated_land, 2),
        "fallow_land_acres": physical_fallow_acres,
        "seasonal_fallow_acres": seasonal_fallow_acres,
        "cropping_intensity_pct": round((allocated_land / total_land_acres * 100.0) if total_land_acres > 0 else 0.0, 1),
        "total_water_mm_acres": round(total_water_mm, 1),
        "total_water_liters": round(total_water_mm * LITERS_PER_MM_ACRE, 0),
        "green_water_mm_acres": round(total_green_mm, 1),
        "blue_water_mm_acres": round(total_blue_mm, 1),
        "green_water_liters": round(total_green_mm * LITERS_PER_MM_ACRE, 0),
        "blue_water_liters": round(total_blue_mm * LITERS_PER_MM_ACRE, 0),
        "green_water_share_pct": green_share_pct,
        "blue_water_share_pct": blue_share_pct,
        "available_blue_water_mm_acres": round(available_water_mm_acres, 1),
        "budget_used_inr": round(peak_seasonal_cost, 0),
        "total_annual_cost_inr": round(total_cost, 0),
        "available_budget_inr": round(total_budget_inr, 0),
        "gross_revenue_inr": round(total_revenue, 0),
        "expected_profit_inr": round(total_profit, 0),
        "tractor_hours_used": round(total_tractor, 1),
        "resource_breakdown": {
            "tractor_hours_used": round(total_tractor, 1),
            "fertilizer_kg_estimated": round(total_fertilizer_kg, 1),
            "seed_cost_inr": round(total_seed_cost_inr, 0),
        },
        "insurance_payout_inr": round(total_insurance_payout, 0),
        "machinery_saved_inr": round(total_machinery_saved, 0),
        "unmet_needs_pct": unmet_needs_pct,
        "water_unmet_pct": round(water_deficit_pct, 1),
        "budget_unmet_pct": round(budget_deficit_pct, 1),
        "tractor_unmet_pct": round(tractor_deficit_pct, 1),
        "binding_limits": binding_limits,
        "season_breakdown": season_breakdown,
        "crop_allocations": crop_breakdown,
    }


def _solve_lp(
    selected_crop_objs: List[Dict[str, Any]],
    crop_econ: Dict[str, Dict[str, Any]],
    total_land_acres: float,
    available_water_mm_acres: float,
    total_budget_inr: float,
    max_tractor_hours: Optional[float],
    priority: float,
    crowding_pct: float,
    max_crop_share_pct: float = 40.0,
    season_mode: str = "sequential",
) -> Dict[str, float]:
    """Solve crop acreage allocation with PuLP LP honoring seasonal land and max share caps."""
    prob = pulp.LpProblem("AgriBalance_Crop_Allocation", pulp.LpMaximize)
    crop_ids = [c["id"] for c in selected_crop_objs]
    if not crop_ids:
        return {}

    area_vars = {
        cid: pulp.LpVariable(f"acres_{cid}", lowBound=0.0, upBound=total_land_acres, cat="Continuous")
        for cid in crop_ids
    }

    max_share_ratio = min(1.0, max(0.20, float(max_crop_share_pct) / 100.0))

    if season_mode == "sequential":
        kharif_ids = [c["id"] for c in selected_crop_objs if c.get("season") == "Kharif"]
        rabi_ids = [c["id"] for c in selected_crop_objs if c.get("season") == "Rabi"]

        if kharif_ids:
            prob += pulp.lpSum(area_vars[cid] for cid in kharif_ids) <= total_land_acres, "Kharif_Land"
            prob += (
                pulp.lpSum(area_vars[cid] * crop_econ[cid]["cost_per_acre_inr"] for cid in kharif_ids)
                <= total_budget_inr
            ), "Kharif_Budget"
            if max_tractor_hours is not None and max_tractor_hours > 0:
                prob += (
                    pulp.lpSum(area_vars[cid] * crop_econ[cid]["tractor_hours_per_acre"] for cid in kharif_ids)
                    <= max_tractor_hours
                ), "Kharif_Tractor"

        if rabi_ids:
            prob += pulp.lpSum(area_vars[cid] for cid in rabi_ids) <= total_land_acres, "Rabi_Land"
            prob += (
                pulp.lpSum(area_vars[cid] * crop_econ[cid]["cost_per_acre_inr"] for cid in rabi_ids)
                <= total_budget_inr
            ), "Rabi_Budget"
            if max_tractor_hours is not None and max_tractor_hours > 0:
                prob += (
                    pulp.lpSum(area_vars[cid] * crop_econ[cid]["tractor_hours_per_acre"] for cid in rabi_ids)
                    <= max_tractor_hours
                ), "Rabi_Tractor"

        # Per-crop share cap within its season (clamped at 1/n_season_crops so small seasons stay feasible)
        for group_ids in (kharif_ids, rabi_ids):
            n_grp = len(group_ids)
            if n_grp >= 2:
                eff_share = max(max_share_ratio, 1.0 / n_grp)
                if crowding_pct > 20.0:
                    anti_herd = max(1.0 / n_grp + 0.05, 1.0 - 0.50 * (crowding_pct / 100.0))
                    eff_share = max(1.0 / n_grp, min(eff_share, anti_herd))
                cap_acres = total_land_acres * min(1.0, eff_share)
                for cid in group_ids:
                    prob += area_vars[cid] <= cap_acres, f"crop_cap_{cid}"
            elif n_grp == 1:
                cid = group_ids[0]
                prob += area_vars[cid] <= total_land_acres * max_share_ratio, f"crop_cap_{cid}"
    else:
        # Single-pool (kharif only, rabi only, or combined)
        n_crops = len(crop_ids)
        prob += pulp.lpSum(area_vars[cid] for cid in crop_ids) <= total_land_acres, "Total_Land"
        prob += (
            pulp.lpSum(area_vars[cid] * crop_econ[cid]["cost_per_acre_inr"] for cid in crop_ids)
            <= total_budget_inr
        ), "Total_Budget"
        if max_tractor_hours is not None and max_tractor_hours > 0:
            prob += (
                pulp.lpSum(area_vars[cid] * crop_econ[cid]["tractor_hours_per_acre"] for cid in crop_ids)
                <= max_tractor_hours
            ), "Tractor_Hours"

        if n_crops >= 2:
            eff_share = max(max_share_ratio, 1.0 / n_crops)
            if crowding_pct > 20.0:
                anti_herd = max(1.0 / n_crops + 0.05, 1.0 - 0.50 * (crowding_pct / 100.0))
                eff_share = max(1.0 / n_crops, min(eff_share, anti_herd))
            cap_acres = total_land_acres * min(1.0, eff_share)
            for cid in crop_ids:
                prob += area_vars[cid] <= cap_acres, f"crop_cap_{cid}"

    # Annual/shared blue irrigation water limit
    prob += (
        pulp.lpSum(area_vars[cid] * crop_econ[cid]["blue_water_mm_per_acre"] for cid in crop_ids)
        <= available_water_mm_acres
    ), "Available_Blue_Water"

    # Normalized multi-objective: (1 - priority) * Profit + priority * Water Saving
    max_profit_per_acre = max(
        [crop_econ[cid]["net_profit_per_acre_inr"] for cid in crop_ids] + [10000.0]
    )
    max_blue_per_acre = max(
        [crop_econ[cid]["blue_water_mm_per_acre"] for cid in crop_ids] + [400.0]
    )

    objective_terms = []
    for cid in crop_ids:
        econ = crop_econ[cid]
        norm_profit = econ["net_profit_per_acre_inr"] / max(1000.0, max_profit_per_acre)
        water_efficiency = max(0.05, 1.08 - (econ["blue_water_mm_per_acre"] / max(100.0, max_blue_per_acre)))
        if econ["is_drought_resistant"]:
            water_efficiency += 0.08 * priority
        score = (1.0 - priority) * norm_profit + priority * water_efficiency
        objective_terms.append(score * area_vars[cid])

    prob += pulp.lpSum(objective_terms), "Weighted_Profit_And_Water_Saving"

    solver = pulp.PULP_CBC_CMD(msg=False)
    prob.solve(solver)

    if pulp.LpStatus[prob.status] != "Optimal":
        return {cid: 0.0 for cid in crop_ids}

    return {
        cid: round(max(0.0, float(pulp.value(area_vars[cid]) or 0.0)), 4)
        for cid in crop_ids
    }


def _generate_why_explanation(
    baseline: Dict[str, Any],
    normal: Dict[str, Any],
    drought_tight: Dict[str, Any],
    priority: float,
    crowding_pct: float,
    no_till: bool,
    drip_irrigation: bool,
    cuma_pooling: bool,
    index_insurance: bool,
    soil_spike_active: bool = False,
    location_short: str = "Indore",
) -> Dict[str, Any]:
    """Generate plain-language English + Hinglish 'Why This Decision?' trade-off insights."""
    top_normal = [c for c in normal["crop_allocations"] if c["acres"] > 0.05]
    top_drought = [c for c in drought_tight["crop_allocations"] if c["acres"] > 0.05]

    top_names = ", ".join(f"{c['crop_name']} ({c['acres']:.1f} ac)" for c in top_normal[:3])
    drought_names = ", ".join(f"{c['crop_name']} ({c['acres']:.1f} ac)" for c in top_drought[:3])

    baseline_map = {c["crop_id"]: c for c in baseline["crop_allocations"]}
    normal_map = {c["crop_id"]: c for c in normal["crop_allocations"]}

    increased_crops = []
    reduced_crops = []
    crop_shift_summary = []
    for cid, base_row in baseline_map.items():
        opt_row = normal_map.get(cid, {"acres": 0.0, "crop_name": base_row["crop_name"]})
        delta = round(opt_row["acres"] - base_row["acres"], 2)
        if abs(delta) >= 0.01:
            crop_shift_summary.append(
                {
                    "crop_id": cid,
                    "crop_name": base_row["crop_name"],
                    "baseline_acres": round(base_row["acres"], 2),
                    "optimized_acres": round(opt_row["acres"], 2),
                    "delta_acres": delta,
                }
            )
            if delta > 0:
                increased_crops.append((base_row["crop_name"], delta))
            else:
                reduced_crops.append((base_row["crop_name"], abs(delta)))

    increased_crops.sort(key=lambda x: x[1], reverse=True)
    reduced_crops.sort(key=lambda x: x[1], reverse=True)
    crop_shift_summary.sort(key=lambda x: abs(x["delta_acres"]), reverse=True)

    profit_gain = normal["expected_profit_inr"] - baseline["expected_profit_inr"]
    water_saved = baseline["blue_water_mm_acres"] - normal["blue_water_mm_acres"]
    unmet_drop = round(baseline["unmet_needs_pct"] - normal["unmet_needs_pct"], 1)

    bullets: List[str] = []

    if reduced_crops and increased_crops:
        red_str = ", ".join(f"{name} (-{amt:.1f} ac)" for name, amt in reduced_crops[:2])
        inc_str = ", ".join(f"{name} (+{amt:.1f} ac)" for name, amt in increased_crops[:2])
        bullets.append(
            f"Smart Crop Shift: Reduced water/cost-heavy {red_str} and increased {inc_str} to maximize return per drop of irrigation water."
        )

    if priority <= 0.30:
        bullets.append(
            f"Profit-First Mode ({int(priority * 100)}% water weight): Prioritized high-margin crops ({top_names or 'feasible mix'}) within your borewell and ₹ limits."
        )
    elif priority >= 0.70:
        bullets.append(
            f"Water-Saver Mode ({int(priority * 100)}% water weight): Prioritized low-blue-water crops ({top_names or 'feasible mix'}) to safeguard {location_short} groundwater."
        )
    else:
        bullets.append(
            f"Balanced Strategy ({int(priority * 100)}% water weight): Paired high-margin crops with green-water-efficient crops ({top_names or 'feasible mix'})."
        )

    if unmet_drop > 0:
        bullets.append(
            f"Unmet Needs Dropped {baseline['unmet_needs_pct']}% → {normal['unmet_needs_pct']}% (-{unmet_drop}%): Equal planting over-stretched resources, whereas PuLP optimization cut irrigation draw by {max(0, round(water_saved)):,} mm-ac and lifted achievable profit by ₹{round(profit_gain):,}."
        )
    elif water_saved > 0:
        bullets.append(
            f"Water Efficiency: Cut blue irrigation water draw by {round(water_saved):,} mm-ac vs. equal planting while generating ₹{normal['expected_profit_inr']:,.0f} net profit."
        )

    market_saturation_warning: Optional[str] = None
    if crowding_pct >= 30:
        max_discount = round(0.28 * crowding_pct, 1)
        market_saturation_warning = (
            f"Market Saturation Warning ({int(crowding_pct)}% regional crowding): When many neighbouring Indore farmers plant the same popular cash crops (Wheat/Soybean), mandi oversupply can depress prices by up to ~{max_discount}%. AgriBalance caps single-crop exposure and diversifies into resilient pulses/millets like Chana & Jowar."
        )
        bullets.append(market_saturation_warning)

    practice_notes = []
    if no_till:
        practice_notes.append("No-Till conserved 15% soil moisture")
    if drip_irrigation:
        practice_notes.append("Drip cut blue irrigation need by 25%")
    if cuma_pooling:
        practice_notes.append(f"CUMA tractor sharing saved ₹{normal['machinery_saved_inr']:,.0f}")
    if index_insurance:
        practice_notes.append(
            f"Index Insurance shielded drought revenue (₹{drought_tight['insurance_payout_inr']:,.0f} drought payout)"
        )
    if practice_notes:
        bullets.append("Practices Active: " + "; ".join(practice_notes) + ".")

    fallow_land_note: Optional[str] = None
    fallow_target = (
        drought_tight if drought_tight["fallow_land_acres"] >= 0.05 else normal
    )
    if fallow_target["fallow_land_acres"] >= 0.05:
        fallow_ac = fallow_target["fallow_land_acres"]
        planted_ac = fallow_target["allocated_land_acres"]
        limits_txt = (
            " & ".join(fallow_target["binding_limits"])
            if fallow_target.get("binding_limits")
            else "available water/budget"
        )
        fallow_land_note = (
            f"Why {fallow_ac:.2f} ac Left Fallow ({fallow_target['scenario_name']}): "
            f"With tight {limits_txt}, planting all acres would spread irrigation too thin and risk total crop failure. "
            f"Concentrating water on {planted_ac:.2f} ac lets the remaining crops reach full yield and protects net income."
        )
        bullets.append(fallow_land_note)

    if soil_spike_active:
        bullets.append(
            "Live Dry-Soil Alert: IoT sensor detected a sudden moisture drop — plan automatically shifted acres away from thirsty crops into drought-hardy crops."
        )

    if normal["allocated_land_acres"] <= 0.01:
        fallow_ac = normal["fallow_land_acres"]
        limits_txt = " & ".join(normal["binding_limits"]) if normal.get("binding_limits") else "water/budget"
        headline = f"Zero Acres Planted (100% Fallow): Insufficient {limits_txt}"
        hinglish_summary = (
            f"Paani ya budget ({limits_txt}) bilkul uplabdh na hone ke kaaran 0.00 ac boya gaya hai aur poori {fallow_ac:.2f} ac (100%) zameen fallow rakhi gayi hai, taaki beej aur khaad ka nuksan na ho."
        )
        bullets = [
            f"Zero Resource Protection: Planting without sufficient {limits_txt} would cause total crop failure and wasted capital; leaving {fallow_ac:.2f} ac (100%) fallow preserves your resources.",
            *( [market_saturation_warning] if market_saturation_warning else [] ),
        ]
    else:
        headline = f"Optimal {location_short} Plan: {top_names}"
        hinglish_summary = (
            f"Normal mausam mein {top_names or 'selected fasal'} lagane se ₹{normal['expected_profit_inr']:,.0f} kamai aur {normal['green_water_share_pct']}% barish (green water) ka fayda milega. "
            f"Agar sukha (-30% rain) aur tight budget aaya, toh {drought_names or '0 ac planted (100% fallow)'} aapki kheti ko surakshit rakhega (Unmet Needs: {drought_tight['unmet_needs_pct']}%)."
        )

    return {
        "headline": headline,
        "hinglish_summary": hinglish_summary,
        "bullets": bullets,
        "market_saturation_warning": market_saturation_warning,
        "fallow_land_note": fallow_land_note,
        "crop_shift_summary": crop_shift_summary,
    }


def run_optimization(
    total_land_acres: float = 5.0,
    available_water_mm_acres: float = 1800.0,
    available_water_liters: Optional[float] = None,
    total_budget_inr: float = 75000.0,
    max_tractor_hours: Optional[float] = 28.0,
    selected_crop_ids: Optional[List[str]] = None,
    no_till: bool = False,
    drip_irrigation: bool = False,
    cuma_pooling: bool = False,
    index_insurance: bool = False,
    priority: float = 0.35,
    crowding_pct: float = 30.0,
    crop_crowding_map: Optional[Dict[str, float]] = None,
    weather_scenario_key: str = "normal",
    soil_moisture_penalty: float = 0.0,
    max_crop_share_pct: float = 40.0,
    season_mode: str = "sequential",
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    location_name: Optional[str] = None,
) -> Dict[str, Any]:
    """Run 3-scenario optimization honoring seasonal rotation, dynamic climate ET0, and max crop share cap."""
    all_crops = load_crops()
    crop_by_id = {c["id"]: c for c in all_crops}

    if selected_crop_ids:
        selected = [crop_by_id[cid] for cid in selected_crop_ids if cid in crop_by_id]
    else:
        selected = all_crops
    if not selected:
        selected = all_crops

    mode = (season_mode or "sequential").strip().lower()
    if mode not in ("sequential", "kharif", "rabi", "combined"):
        mode = "sequential"

    if mode == "kharif":
        season_filtered = [c for c in selected if c.get("season") == "Kharif"]
        selected = season_filtered or selected
    elif mode == "rabi":
        season_filtered = [c for c in selected if c.get("season") == "Rabi"]
        selected = season_filtered or selected

    if available_water_liters is not None and available_water_liters > 0:
        water_mm_acres = available_water_liters / LITERS_PER_MM_ACRE
    else:
        water_mm_acres = max(0.0, float(available_water_mm_acres))

    land = max(0.1, float(total_land_acres))
    budget = max(0.0, float(total_budget_inr))
    tractor_limit = float(max_tractor_hours) if max_tractor_hours is not None and max_tractor_hours > 0 else None
    prio = min(1.0, max(0.0, float(priority)))
    crowd = min(100.0, max(0.0, float(crowding_pct)))
    max_share_pct = min(100.0, max(20.0, float(max_crop_share_pct)))

    # Fetch weather contexts for active weather display, Normal/Heavy, and Drought at selected location
    active_weather = get_weather_forecast(
        scenario=weather_scenario_key,
        lat=lat,
        lon=lon,
        location_name=location_name,
    )
    normal_scenario_key = "heavy" if weather_scenario_key == "heavy" else "normal"
    normal_weather = (
        active_weather
        if normal_scenario_key == weather_scenario_key
        else get_weather_forecast(
            scenario=normal_scenario_key,
            lat=lat,
            lon=lon,
            location_name=location_name,
        )
    )
    drought_weather = (
        active_weather
        if weather_scenario_key == "drought"
        else get_weather_forecast(
            scenario="drought",
            lat=lat,
            lon=lon,
            location_name=location_name,
        )
    )

    location_short = active_weather["location"].split(",")[0].strip() or "Indore"
    raw_et0_baseline = float(active_weather["metrics"].get("et0_daily_raw_mm", 3.9) or 3.9)
    climate_et0_factor = round(min(1.25, max(0.85, raw_et0_baseline / 3.9)), 3)

    # 1. Fixed Equal Baseline (evaluated per active season without smart optimization)
    baseline_econ = {
        c["id"]: _compute_crop_economics(
            crop=c,
            weather_scenario=normal_weather["scenario"],
            no_till=False,
            drip_irrigation=False,
            cuma_pooling=False,
            index_insurance=False,
            crowding_pct=crowd,
            crop_crowding_map=crop_crowding_map,
            soil_moisture_penalty=soil_moisture_penalty,
            climate_et0_factor=climate_et0_factor,
        )
        for c in selected
    }
    if mode == "sequential":
        kharif_sel = [c for c in selected if c.get("season") == "Kharif"]
        rabi_sel = [c for c in selected if c.get("season") == "Rabi"]
        baseline_alloc: Dict[str, float] = {}
        for c in kharif_sel:
            baseline_alloc[c["id"]] = land / len(kharif_sel)
        for c in rabi_sel:
            baseline_alloc[c["id"]] = land / len(rabi_sel)
    else:
        equal_share = land / len(selected)
        baseline_alloc = {c["id"]: equal_share for c in selected}

    baseline_result = _build_scenario_metrics(
        allocations_acres=baseline_alloc,
        crop_econ=baseline_econ,
        total_land_acres=land,
        available_water_mm_acres=water_mm_acres,
        total_budget_inr=budget,
        max_tractor_hours=tractor_limit,
        season_mode=mode,
        is_baseline=True,
    )
    baseline_result["scenario_id"] = "baseline"
    baseline_result["name"] = "Fixed Baseline (Equal Split)"
    baseline_result["short_label"] = "Fixed Baseline"
    baseline_result["scenario_name"] = "Fixed Equal Baseline"
    baseline_result["scenario_badge"] = "Unoptimized Equal Split"

    # 2. Normal Weather Scenario (LP optimized with farmer's chosen toggles & weather scenario)
    normal_econ = {
        c["id"]: _compute_crop_economics(
            crop=c,
            weather_scenario=normal_weather["scenario"],
            no_till=no_till,
            drip_irrigation=drip_irrigation,
            cuma_pooling=cuma_pooling,
            index_insurance=index_insurance,
            crowding_pct=crowd,
            crop_crowding_map=crop_crowding_map,
            soil_moisture_penalty=soil_moisture_penalty,
            climate_et0_factor=climate_et0_factor,
        )
        for c in selected
    }
    normal_alloc = _solve_lp(
        selected_crop_objs=selected,
        crop_econ=normal_econ,
        total_land_acres=land,
        available_water_mm_acres=water_mm_acres,
        total_budget_inr=budget,
        max_tractor_hours=tractor_limit,
        priority=prio,
        crowding_pct=crowd,
        max_crop_share_pct=max_share_pct,
        season_mode=mode,
    )
    normal_result = _build_scenario_metrics(
        allocations_acres=normal_alloc,
        crop_econ=normal_econ,
        total_land_acres=land,
        available_water_mm_acres=water_mm_acres,
        total_budget_inr=budget,
        max_tractor_hours=tractor_limit,
        season_mode=mode,
        is_baseline=False,
    )
    is_heavy = normal_weather["scenario"]["key"] == "heavy"
    normal_result["scenario_id"] = "normal_optimized"
    normal_result["name"] = (
        "Heavy Rainfall + Standard Budget" if is_heavy else "Normal Weather + Standard Budget"
    )
    normal_result["short_label"] = "Heavy + Standard" if is_heavy else "Normal + Standard"
    normal_result["scenario_name"] = (
        "Heavy Rainfall Optimized" if is_heavy else "Normal Weather Scenario"
    )
    normal_result["scenario_badge"] = normal_weather["scenario"]["label"]

    # 3. Drought + Tight Budget Scenario (-30% rain, +15% ET0, -25% borewell water, -20% tight budget)
    drought_water_avail = water_mm_acres * 0.75
    drought_budget_avail = budget * 0.80
    drought_econ = {
        c["id"]: _compute_crop_economics(
            crop=c,
            weather_scenario=drought_weather["scenario"],
            no_till=no_till,
            drip_irrigation=drip_irrigation,
            cuma_pooling=cuma_pooling,
            index_insurance=index_insurance,
            crowding_pct=crowd,
            crop_crowding_map=crop_crowding_map,
            soil_moisture_penalty=soil_moisture_penalty,
            climate_et0_factor=climate_et0_factor,
        )
        for c in selected
    }
    drought_alloc = _solve_lp(
        selected_crop_objs=selected,
        crop_econ=drought_econ,
        total_land_acres=land,
        available_water_mm_acres=drought_water_avail,
        total_budget_inr=drought_budget_avail,
        max_tractor_hours=tractor_limit,
        priority=max(prio, 0.45),
        crowding_pct=crowd,
        max_crop_share_pct=max_share_pct,
        season_mode=mode,
    )
    drought_result = _build_scenario_metrics(
        allocations_acres=drought_alloc,
        crop_econ=drought_econ,
        total_land_acres=land,
        available_water_mm_acres=drought_water_avail,
        total_budget_inr=drought_budget_avail,
        max_tractor_hours=tractor_limit,
        season_mode=mode,
        is_baseline=False,
    )
    drought_result["scenario_id"] = "drought_tight"
    drought_result["name"] = "Drought + Tight Budget"
    drought_result["short_label"] = "Drought + Tight"
    drought_result["scenario_name"] = "Drought + Tight Budget Scenario"
    drought_result["scenario_badge"] = "Drought (-30% Rain) & -20% Budget"

    explanation = _generate_why_explanation(
        baseline=baseline_result,
        normal=normal_result,
        drought_tight=drought_result,
        priority=prio,
        crowding_pct=crowd,
        no_till=no_till,
        drip_irrigation=drip_irrigation,
        cuma_pooling=cuma_pooling,
        index_insurance=index_insurance,
        soil_spike_active=soil_moisture_penalty > 0,
        location_short=location_short,
    )

    comparison_summary = {
        "water_saved_vs_baseline_mm_ac": round(
            baseline_result["blue_water_mm_acres"] - normal_result["blue_water_mm_acres"], 1
        ),
        "extra_profit_vs_baseline_inr": round(
            normal_result["expected_profit_inr"] - baseline_result["expected_profit_inr"], 0
        ),
        "unmet_needs_reduction_pct": round(
            baseline_result["unmet_needs_pct"] - normal_result["unmet_needs_pct"], 1
        ),
    }

    return {
        "inputs": {
            "total_land_acres": land,
            "available_water_mm_acres": round(water_mm_acres, 1),
            "available_water_liters": round(water_mm_acres * LITERS_PER_MM_ACRE, 0),
            "total_budget_inr": budget,
            "max_tractor_hours": tractor_limit,
            "selected_crops": [c["id"] for c in selected],
            "max_crop_share_pct": max_share_pct,
            "season_mode": mode,
            "toggles": {
                "no_till": no_till,
                "drip_irrigation": drip_irrigation,
                "cuma_pooling": cuma_pooling,
                "index_insurance": index_insurance,
            },
            "priority": prio,
            "crowding_pct": crowd,
            "weather_scenario": weather_scenario_key,
            "soil_moisture_penalty": soil_moisture_penalty,
            "location": active_weather["location"],
            "coordinates": active_weather["coordinates"],
            "climate_et0_factor": climate_et0_factor,
        },
        "weather": active_weather,
        "active_scenario_id": "drought_tight" if weather_scenario_key == "drought" else "normal_optimized",
        "scenarios": {
            "baseline": baseline_result,
            "normal": normal_result,
            "drought_tight": drought_result,
        },
        "comparison": [baseline_result, normal_result, drought_result],
        "comparison_summary": comparison_summary,
        "explanation": explanation,
    }
