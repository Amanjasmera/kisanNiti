"""Weather & FAO-56 ET0 service for Indore, Madhya Pradesh (Open-Meteo + pyfao56)."""

from __future__ import annotations

from datetime import datetime, timezone
import math
import statistics
import time
from typing import Any, Dict, List, Optional

import requests

from services.water_balance import compute_fao56_reference_et0

INDORE_LAT = 22.7196
INDORE_LON = 75.8577
INDORE_ELEVATION_M = 553.0
INDORE_LOCATION_LABEL = "Indore, Madhya Pradesh (Malwa Plateau)"

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
OPEN_METEO_GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"
CACHE_TTL_SECONDS = 300

FALLBACK_LOCATIONS: List[Dict[str, Any]] = [
    {"name": "Indore", "admin1": "Madhya Pradesh", "country": "India", "latitude": 22.7196, "longitude": 75.8577},
    {"name": "Bhopal", "admin1": "Madhya Pradesh", "country": "India", "latitude": 23.2599, "longitude": 77.4126},
    {"name": "Dewas", "admin1": "Madhya Pradesh", "country": "India", "latitude": 22.9676, "longitude": 76.0534},
    {"name": "Ujjain", "admin1": "Madhya Pradesh", "country": "India", "latitude": 23.1765, "longitude": 75.7885},
    {"name": "Sehore", "admin1": "Madhya Pradesh", "country": "India", "latitude": 23.2032, "longitude": 77.0844},
    {"name": "Pune", "admin1": "Maharashtra", "country": "India", "latitude": 18.5204, "longitude": 73.8567},
    {"name": "Nagpur", "admin1": "Maharashtra", "country": "India", "latitude": 21.1458, "longitude": 79.0882},
    {"name": "Jaipur", "admin1": "Rajasthan", "country": "India", "latitude": 26.9124, "longitude": 75.7873},
    {"name": "Nashik", "admin1": "Maharashtra", "country": "India", "latitude": 19.9975, "longitude": 73.7898},
]

WEATHER_SCENARIOS: Dict[str, Dict[str, Any]] = {
    "normal": {
        "key": "normal",
        "label": "Normal Rainfall",
        "short_label": "Normal",
        "rain_multiplier": 1.0,
        "et0_multiplier": 1.0,
        "description": "Standard Indore seasonal rainfall and evapotranspiration outlook.",
    },
    "drought": {
        "key": "drought",
        "label": "Low Rainfall (Drought -30% rain)",
        "short_label": "Drought (-30% Rain)",
        "rain_multiplier": 0.70,
        "et0_multiplier": 1.15,
        "description": "30% rainfall deficit with 15% elevated evapotranspiration demand.",
    },
    "heavy": {
        "key": "heavy",
        "label": "Heavy Rainfall (+40% rain)",
        "short_label": "Heavy (+40% Rain)",
        "rain_multiplier": 1.40,
        "et0_multiplier": 0.90,
        "description": "40% higher monsoon/seasonal rainfall boosting green water availability.",
    },
}

# Realistic Indore fallback forecast when offline or Open-Meteo is unreachable.
OFFLINE_FALLBACK_RAW: Dict[str, Any] = {
    "current": {
        "temperature_2m": 27.4,
        "relative_humidity_2m": 58.0,
        "precipitation": 0.0,
    },
    "daily": {
        "time": [
            "Day 1",
            "Day 2",
            "Day 3",
            "Day 4",
            "Day 5",
            "Day 6",
            "Day 7",
        ],
        "temperature_2m_max": [30.2, 31.0, 29.5, 28.8, 30.1, 31.4, 30.6],
        "temperature_2m_min": [18.1, 18.6, 17.9, 17.5, 18.0, 18.9, 18.3],
        "precipitation_sum": [2.4, 5.8, 11.2, 8.5, 1.8, 0.4, 3.9],
        "precipitation_probability_max": [35, 55, 70, 60, 25, 15, 45],
        "et0_fao_evapotranspiration": [3.9, 4.1, 3.6, 3.5, 4.0, 4.3, 3.8],
        "shortwave_radiation_sum": [18.2, 19.0, 16.4, 15.8, 18.6, 19.5, 17.9],
        "relative_humidity_2m_max": [76, 80, 86, 84, 74, 70, 78],
        "relative_humidity_2m_min": [38, 40, 48, 46, 36, 33, 41],
        "wind_speed_10m_max": [11.5, 12.2, 14.0, 13.1, 10.8, 10.2, 11.8],
    },
}

_weather_cache: Dict[str, Dict[str, Any]] = {}


def _safe_mean(values: List[Optional[float]], default: float) -> float:
    clean = [float(v) for v in values if v is not None and not math.isnan(float(v))]
    return round(sum(clean) / len(clean), 2) if clean else default


def _compute_pyfao56_et0(
    tmax: float,
    tmin: float,
    rhmax: float,
    rhmin: float,
    srad_mj: float,
    wind_kmh: float,
    doy: int,
    elevation_m: float = INDORE_ELEVATION_M,
    latitude_deg: float = INDORE_LAT,
) -> float:
    """Delegate daily short-crop ASCE/FAO-56 reference ET0 calculation to water_balance helper."""
    return compute_fao56_reference_et0(
        tmax=tmax,
        tmin=tmin,
        rhmax=rhmax,
        rhmin=rhmin,
        srad_mj=srad_mj,
        wind_kmh=wind_kmh,
        doy=doy,
        elevation_m=elevation_m,
        latitude_deg=latitude_deg,
    )


def _compute_uncertainty(daily: Dict[str, Any], location_short: str = "Indore") -> Dict[str, Any]:
    """Derive Low/Medium/High confidence score from forecast spread."""
    precip_vals = [float(x or 0.0) for x in daily.get("precipitation_sum", [])]
    prob_vals = [float(x or 0.0) for x in daily.get("precipitation_probability_max", [])]
    et0_vals = [float(x or 0.0) for x in daily.get("et0_fao_evapotranspiration", [])]
    tmax_vals = [float(x or 0.0) for x in daily.get("temperature_2m_max", [])]
    tmin_vals = [float(x or 0.0) for x in daily.get("temperature_2m_min", [])]

    rain_mean = statistics.mean(precip_vals) if precip_vals else 0.0
    rain_std = statistics.pstdev(precip_vals) if len(precip_vals) > 1 else 0.0
    rain_cv = rain_std / (rain_mean + 1.0)

    prob_spread = (max(prob_vals) - min(prob_vals)) / 100.0 if len(prob_vals) > 1 else 0.2
    et0_mean = statistics.mean(et0_vals) if et0_vals else 4.0
    et0_std = statistics.pstdev(et0_vals) if len(et0_vals) > 1 else 0.2
    et0_cv = et0_std / max(1.0, et0_mean)

    temp_swing = (
        statistics.mean([mx - mn for mx, mn in zip(tmax_vals, tmin_vals)])
        if tmax_vals and tmin_vals
        else 11.0
    )

    # Combined normalized uncertainty index (0 = very stable, 1 = very erratic)
    spread_index = min(
        1.0,
        0.42 * min(1.5, rain_cv) + 0.33 * prob_spread + 0.25 * min(1.0, et0_cv * 3.0),
    )

    if spread_index <= 0.34:
        confidence = "High"
        score = round(1.0 - spread_index * 0.45, 2)
        summary = (
            f"Consistent 7-day {location_short} outlook (ET0 CV {et0_cv:.2f}, rain spread {prob_spread * 100:.0f}%)."
        )
    elif spread_index <= 0.62:
        confidence = "Medium"
        score = round(1.0 - spread_index * 0.55, 2)
        summary = (
            f"Moderate rain-probability spread ({prob_spread * 100:.0f}% range across 7 days); keep buffer irrigation ready."
        )
    else:
        confidence = "Low"
        score = round(max(0.25, 1.0 - spread_index * 0.72), 2)
        summary = (
            f"High forecast volatility (rain CV {rain_cv:.2f}, {prob_spread * 100:.0f}% probability swing); favour drought-resilient diversification."
        )

    return {
        "confidence": confidence,
        "confidence_score": score,
        "spread_index": round(spread_index, 3),
        "rain_cv": round(rain_cv, 3),
        "et0_cv": round(et0_cv, 3),
        "precip_prob_spread_pct": round(prob_spread * 100.0, 1),
        "avg_diurnal_temp_range_c": round(temp_swing, 1),
        "summary": summary,
    }


def _fetch_open_meteo_raw(
    lat: float = INDORE_LAT,
    lon: float = INDORE_LON,
    force_refresh: bool = False,
) -> tuple[Dict[str, Any], str]:
    now = time.time()
    cache_key = f"{lat:.4f}:{lon:.4f}"
    cached = _weather_cache.get(cache_key)
    if (
        not force_refresh
        and cached is not None
        and (now - cached["timestamp"]) < CACHE_TTL_SECONDS
    ):
        return cached["payload"], cached["source"]

    params = {
        "latitude": round(lat, 4),
        "longitude": round(lon, 4),
        "current": "temperature_2m,relative_humidity_2m,precipitation",
        "daily": (
            "temperature_2m_max,temperature_2m_min,precipitation_sum,"
            "precipitation_probability_max,et0_fao_evapotranspiration,"
            "shortwave_radiation_sum,relative_humidity_2m_max,"
            "relative_humidity_2m_min,wind_speed_10m_max"
        ),
        "forecast_days": 7,
        "timezone": "auto",
    }

    try:
        response = requests.get(OPEN_METEO_URL, params=params, timeout=5)
        response.raise_for_status()
        data = response.json()
        if "daily" not in data:
            raise ValueError("Missing 'daily' key in Open-Meteo response")
        _weather_cache[cache_key] = {
            "timestamp": now,
            "payload": data,
            "source": "open_meteo_live",
        }
        return data, "open_meteo_live"
    except Exception:
        # Clean offline fallback if network is blocked or unavailable
        return OFFLINE_FALLBACK_RAW, "offline_fallback"


def search_locations(query: str, count: int = 5) -> Dict[str, Any]:
    """Query Open-Meteo Geocoding API for districts/cities with offline fallback."""
    clean_q = (query or "").strip()
    if not clean_q:
        return {"query": "", "source": "empty", "results": []}

    limit = max(1, min(10, int(count)))
    try:
        response = requests.get(
            OPEN_METEO_GEOCODE_URL,
            params={"name": clean_q, "count": limit, "language": "en", "format": "json"},
            timeout=5,
        )
        response.raise_for_status()
        data = response.json()
        raw_results = data.get("results") or []
        results = []
        for item in raw_results[:limit]:
            name = item.get("name") or clean_q
            admin1 = item.get("admin1") or ""
            country = item.get("country") or ""
            parts = [p for p in (name, admin1, country) if p]
            results.append(
                {
                    "id": item.get("id"),
                    "name": name,
                    "admin1": admin1,
                    "country": country,
                    "latitude": round(float(item["latitude"]), 4),
                    "longitude": round(float(item["longitude"]), 4),
                    "elevation_m": item.get("elevation"),
                    "label": ", ".join(parts),
                }
            )
        return {
            "query": clean_q,
            "source": "open_meteo_geocoding",
            "results": results,
        }
    except Exception:
        q_lower = clean_q.lower()
        matched = [
            {
                **loc,
                "label": ", ".join(
                    p for p in (loc["name"], loc["admin1"], loc["country"]) if p
                ),
            }
            for loc in FALLBACK_LOCATIONS
            if q_lower in loc["name"].lower() or q_lower in loc["admin1"].lower()
        ][:limit]
        return {
            "query": clean_q,
            "source": "offline_fallback",
            "results": matched,
        }


def get_weather_forecast(
    scenario: str = "normal",
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    location_name: Optional[str] = None,
    force_refresh: bool = False,
) -> Dict[str, Any]:
    """Return dynamic location weather metrics, FAO-56 ET0, scenario multipliers, and confidence."""
    scenario_key = (scenario or "normal").strip().lower()
    if scenario_key not in WEATHER_SCENARIOS:
        scenario_key = "normal"
    sc = WEATHER_SCENARIOS[scenario_key]

    target_lat = float(lat) if lat is not None else INDORE_LAT
    target_lon = float(lon) if lon is not None else INDORE_LON
    is_default_indore = (
        abs(target_lat - INDORE_LAT) < 0.02 and abs(target_lon - INDORE_LON) < 0.02
    )
    if location_name and location_name.strip():
        resolved_location = location_name.strip()
    elif is_default_indore:
        resolved_location = INDORE_LOCATION_LABEL
    else:
        resolved_location = f"Location ({target_lat:.4f}, {target_lon:.4f})"
    location_short = resolved_location.split(",")[0].strip() or "Indore"

    raw, source = _fetch_open_meteo_raw(
        lat=target_lat, lon=target_lon, force_refresh=force_refresh
    )
    daily = raw.get("daily", {})
    current = raw.get("current", {})
    elevation_m = float(raw.get("elevation", INDORE_ELEVATION_M) or INDORE_ELEVATION_M)

    tmax_avg = _safe_mean(daily.get("temperature_2m_max", []), 30.2)
    tmin_avg = _safe_mean(daily.get("temperature_2m_min", []), 18.2)
    temp_mean = round((tmax_avg + tmin_avg) / 2.0, 1)
    current_temp = float(current.get("temperature_2m", temp_mean) or temp_mean)

    rhmax_avg = _safe_mean(daily.get("relative_humidity_2m_max", []), 78.0)
    rhmin_avg = _safe_mean(daily.get("relative_humidity_2m_min", []), 39.0)
    humidity_mean = round(
        float(current.get("relative_humidity_2m", (rhmax_avg + rhmin_avg) / 2.0) or 58.0),
        1,
    )

    srad_avg = _safe_mean(daily.get("shortwave_radiation_sum", []), 17.8)
    wind_avg = _safe_mean(daily.get("wind_speed_10m_max", []), 11.8)

    raw_rain_7d = round(
        sum(float(x or 0.0) for x in daily.get("precipitation_sum", [])), 2
    )
    raw_et0_daily = _safe_mean(daily.get("et0_fao_evapotranspiration", []), 3.9)

    doy = datetime.now(timezone.utc).timetuple().tm_yday
    pyfao56_et0 = _compute_pyfao56_et0(
        tmax=tmax_avg,
        tmin=tmin_avg,
        rhmax=rhmax_avg,
        rhmin=rhmin_avg,
        srad_mj=srad_avg,
        wind_kmh=wind_avg,
        doy=doy,
        elevation_m=elevation_m,
        latitude_deg=target_lat,
    )

    rain_mult = sc["rain_multiplier"]
    et0_mult = sc["et0_multiplier"]

    # Adjust baseline for scenario multipliers
    scenario_rain_7d = round(raw_rain_7d * rain_mult, 2)
    scenario_et0_daily = round(raw_et0_daily * et0_mult, 2)
    scenario_pyfao56_et0 = round(pyfao56_et0 * et0_mult, 2)

    uncertainty = _compute_uncertainty(daily, location_short=location_short)
    if scenario_key == "drought" and uncertainty["confidence"] == "High":
        uncertainty["confidence"] = "Medium"
        uncertainty["confidence_score"] = round(min(0.68, uncertainty["confidence_score"]), 2)
        uncertainty["summary"] = (
            "Drought stress scenario (-30% rain) lowers forecast certainty; moisture buffer recommended."
        )

    times = daily.get("time", [])
    precips = daily.get("precipitation_sum", [])
    et0s = daily.get("et0_fao_evapotranspiration", [])
    probs = daily.get("precipitation_probability_max", [])
    tmaxs = daily.get("temperature_2m_max", [])
    tmins = daily.get("temperature_2m_min", [])

    daily_series = []
    for idx in range(min(7, len(times))):
        daily_series.append(
            {
                "date": times[idx],
                "temp_max_c": tmaxs[idx] if idx < len(tmaxs) else tmax_avg,
                "temp_min_c": tmins[idx] if idx < len(tmins) else tmin_avg,
                "rainfall_mm": round(
                    float(precips[idx] or 0.0) * rain_mult, 2
                )
                if idx < len(precips)
                else 0.0,
                "et0_mm": round(
                    float(et0s[idx] or raw_et0_daily) * et0_mult, 2
                )
                if idx < len(et0s)
                else scenario_et0_daily,
                "precip_prob_pct": probs[idx] if idx < len(probs) else 35,
            }
        )

    scenario_meta = dict(sc)
    if scenario_key == "normal":
        scenario_meta["description"] = (
            f"Standard {location_short} seasonal rainfall and evapotranspiration outlook."
        )

    return {
        "location": resolved_location,
        "coordinates": {
            "lat": round(target_lat, 4),
            "lon": round(target_lon, 4),
            "elevation_m": round(elevation_m, 1),
        },
        "source": source,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "scenario": {
            "key": scenario_meta["key"],
            "label": scenario_meta["label"],
            "short_label": scenario_meta["short_label"],
            "rain_multiplier": rain_mult,
            "et0_multiplier": et0_mult,
            "description": scenario_meta["description"],
        },
        "available_scenarios": list(WEATHER_SCENARIOS.values()),
        "metrics": {
            "temperature_c": round(current_temp, 1),
            "temp_max_c": round(tmax_avg, 1),
            "temp_min_c": round(tmin_avg, 1),
            "humidity_pct": round(humidity_mean, 1),
            "rainfall_7d_raw_mm": raw_rain_7d,
            "rainfall_7d_mm": scenario_rain_7d,
            "et0_daily_raw_mm": raw_et0_daily,
            "et0_daily_mm": scenario_et0_daily,
            "pyfao56_et0_daily_mm": scenario_pyfao56_et0,
        },
        "uncertainty": uncertainty,
        "daily_forecast": daily_series,
    }

