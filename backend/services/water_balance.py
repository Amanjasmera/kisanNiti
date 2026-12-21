"""FAO-56 / pyfao56 reference ET0 and Green vs. Blue crop water balance helper.

Aligns AgriBalance seasonal water demand with FAO Irrigation and Drainage Paper No. 56:
- Reference evapotranspiration (ET0) computed via ``pyfao56.refet.ascedaily`` (ASCE
  Standardized Short-Crop Penman-Monteith equation), with a zero-dependency Hargreaves
  fallback when meteorological inputs are incomplete or offline.
- Crop water demand (ETc = Kc * ET0) partitioned into:
  * Green Water: effective rainfall and stored root-zone soil moisture
  * Blue Water: net irrigation requirement supplied via borewell, pond, or canal
- Practice modifiers:
  * No-Till Farming: retains ~15% soil moisture (reduces crop ET loss factor to 0.85)
  * Drip Irrigation: improves application efficiency (reduces blue water draw by 25%)
"""

from __future__ import annotations

import math
from typing import Dict

import pyfao56.refet as fao_refet

DEFAULT_ELEVATION_M = 553.0
DEFAULT_LATITUDE_DEG = 22.7196


def compute_fao56_reference_et0(
    tmax: float,
    tmin: float,
    rhmax: float,
    rhmin: float,
    srad_mj: float,
    wind_kmh: float,
    doy: int,
    elevation_m: float = DEFAULT_ELEVATION_M,
    latitude_deg: float = DEFAULT_LATITUDE_DEG,
) -> float:
    """Compute daily FAO-56 / ASCE Standardized short-crop ET0 (mm/day) via pyfao56."""
    safe_tmax = float(tmax)
    safe_tmin = min(float(tmin), safe_tmax - 0.5)
    safe_srad = max(4.0, float(srad_mj))
    safe_wind_ms = max(0.5, float(wind_kmh) / 3.6)
    safe_doy = max(1, min(365, int(doy)))

    try:
        et0 = fao_refet.ascedaily(
            rfcrp="S",
            z=elevation_m,
            lat=latitude_deg,
            doy=safe_doy,
            israd=safe_srad,
            tmax=safe_tmax,
            tmin=safe_tmin,
            rhmax=min(100.0, max(10.0, float(rhmax))),
            rhmin=min(100.0, max(5.0, float(rhmin))),
            wndsp=safe_wind_ms,
            wndht=10.0,
        )
        if math.isnan(float(et0)) or float(et0) <= 0:
            raise ValueError("Invalid ET0 returned by pyfao56")
        return round(float(et0), 2)
    except Exception:
        # Clean offline Hargreaves-Samani fallback (mm/day)
        tmean = (safe_tmax + safe_tmin) / 2.0
        tdiff = max(1.0, safe_tmax - safe_tmin)
        et0_fallback = 0.0023 * (tmean + 17.8) * math.sqrt(tdiff) * 0.408 * safe_srad
        return round(max(1.5, et0_fallback), 2)


def compute_crop_water_split(
    base_water_req_mm: float,
    green_water_share: float,
    kc_mid: float = 1.1,
    reference_et0_mm_day: float = 4.0,
    rain_multiplier: float = 1.0,
    et0_multiplier: float = 1.0,
    no_till: bool = False,
    drip_irrigation: bool = False,
    soil_moisture_penalty: float = 0.0,
) -> Dict[str, float]:
    """Partition FAO-56 adjusted seasonal crop water into Green (rain) and Blue (irrigation)."""
    moisture_factor = 0.85 if no_till else 1.0
    spike_demand_factor = 1.0 + max(0.0, float(soil_moisture_penalty))
    eff_total_water_mm = (
        max(0.0, float(base_water_req_mm))
        * max(0.5, float(et0_multiplier))
        * moisture_factor
        * spike_demand_factor
    )

    adj_green_share = min(0.96, max(0.05, float(green_water_share) * max(0.1, float(rain_multiplier))))
    if soil_moisture_penalty > 0:
        adj_green_share = max(0.05, adj_green_share * (1.0 - min(0.5, float(soil_moisture_penalty))))

    green_water_mm = eff_total_water_mm * adj_green_share
    raw_blue_water_mm = max(0.0, eff_total_water_mm - green_water_mm)
    blue_water_mm = raw_blue_water_mm * (0.75 if drip_irrigation else 1.0)
    net_total_water_mm = green_water_mm + blue_water_mm

    peak_etc_mm_day = round(max(0.5, float(kc_mid) * float(reference_et0_mm_day) * float(et0_multiplier)), 2)

    return {
        "green_water_mm": round(green_water_mm, 2),
        "blue_water_mm": round(blue_water_mm, 2),
        "total_water_mm": round(net_total_water_mm, 2),
        "peak_etc_mm_day": peak_etc_mm_day,
    }

