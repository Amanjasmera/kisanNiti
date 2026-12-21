# AgriBalance — Smart Kheti & Resource Optimiser (`Khet ka Digital Saathi`)

**Nexathon 2026 — Problem Statement 14 (PS-14): Medium/Software Agriculture Decision-Support Optimiser**

AgriBalance is a farmer-friendly, mathematically grounded agricultural decision-support platform designed for **Indore, Madhya Pradesh (Malwa Plateau)**. It empowers farmers and FPOs to allocate limited land, borewell irrigation water, working capital, and tractor hours across regional crops while protecting against drought stress, regional crowding, and sudden soil moisture drops.

---

## Project Overview & PS-14 Problem Summary

Smallholder farmers frequently split plots evenly across familiar crops or follow neighbour planting trends. Under erratic rainfall or tight capital, equal planting leads to high **Unmet Water & Budget Needs (%)**, mid-season crop stress, groundwater depletion, and oversupply price pressure at harvest.

**AgriBalance** bridges mathematical Linear Programming (LP) with a clear **"Khet ka Digital Saathi"** interface focused strictly on **Water Detection, Soil Moisture, and Resource Optimisation**.

---

## Core Features

### 1. Dashboard — PuLP Resource Optimiser
- **PuLP Linear Programming Engine**: Optimises crop acreage across 6 Indore-tuned crops (**Wheat, Rice, Soybean, Maize, Jowar, Chickpea/Chana**) subject to Land (acres), Available Blue Water (`mm-acres` & Lakh Liters), Total Budget (`₹`), and Tractor Hours.
- **3 Side-by-Side Scenarios + Custom Columns**:
  - **Fixed Baseline (Equal Split)**: Shows real-world resource shortfall (`Unmet Needs %`) and scaled achievable returns when water or capital runs short.
  - **Normal Weather + Standard Budget**: Optimal profit-water crop mix.
  - **Drought + Tight Budget**: Stress-tested plan under `-30%` rainfall, `+15%` ET₀, `-25%` irrigation supply, and `-20%` budget.
  - **`+ Add Custom Scenario`**: Build and compare up to 5 scenario columns live.
- **Unmet Needs (%) & Fallow Land Safeguard**: Clearly displays `Unmet Needs (%)` dropping from Baseline to Optimised and tags unallocated acreage (`"X.XX ac Left Fallow (Water Saved)"`) when leaving land fallow prevents total crop failure.
- **Practice & Risk Controls**:
  - **One-Click Demo Presets**: `Normal Season (5 ac, ₹1L)`, `Tight Drought (5 ac, 600 mm-ac, ₹1L)`, and `High Crowding Glut (80% Wheat/Aloo)`.
  - **Practice Toggles**: `No-Till Farming` (`-15%` moisture demand), `Drip Irrigation` (`-25%` blue water), `CUMA Cooperative Sharing` (`-20%` machinery cost / `-10%` tractor hrs), and `Index Insurance Shield` (drought revenue floor).
  - **Priority & Anti-Herd Sliders**: Balance `Max Profit ⟷ Max Water Saving` and counter regional crowding saturation.
- **Interactive Recharts & `"Why This Decision?"` Explainer**:
  - Grouped Bar Chart (`Green Rainwater vs. Blue Irrigation Water`), Stacked Bar & Donut Charts (`Crop Allocation in Acres`), plus plain-language English & **Hinglish** (`Kisan Salah`) trade-off callouts.

### 2. Water & Soil Plan (`Core Hero Tab`)
- **Simulated ESP32 Soil Sensor Card**: Tracks root-zone **Soil Moisture (%)**, **Soil Temp (°C)**, and **pH**, synced bidirectionally with `"Simulate Dry Soil Sensor"` (`46.0% → 18.5%` dry spike triggers instant PuLP replanning).
- **"Aaj ki Salah" Irrigation Alert Banner**: Surfaces `"Agle 2 din baarish ki sambhavna hai, sinchai filhal rokein"` whenever 2-day precipitation probability exceeds `40%` (with a live preview toggle for judging demos).
- **Water Share Network**: Interactive `"Mere paas atirikt paani hai (Offer Water)"` and `"Kya aapko paani chahiye? (Request Water)"` flows alongside nearby Indore farmer water-sharing cards.

### 3. Kisan Chaupal
- **Community Experience Feed**: Lightweight Indore/Malwa farmer posts covering No-Till moisture savings, drip irrigation, and drought-resilient crop choices with interactive likes and comments.
- **Nearby Resource Exchange**: Shared machinery listings (e.g., `"Tractor kiraye par — 1 km door"`) linked directly to the **CUMA Cooperative Sharing (-20% Cost)** toggle.

### 4. Seed & Fertilizer Guide
- Clean crop-wise agronomy cards detailing Malwa varieties, seed rates (`kg/acre`), basal/top-dress NPK schedules, rainwater shares, and moisture conservation tips.

---

## Explicit Scope Exclusions

To keep AgriBalance laser-focused on **Water Detection, Soil Moisture, and Resource Optimisation**:
- **No Emergency Support / Khet Emergency Support** modules or tabs are included.
- **No Mandi Decision Support, Mandi Bhav, eNAM integration, or Market tab** is included.

---

## Tech Stack

| Component | Technology |
| :--- | :--- |
| **Backend API** | Python 3.11, FastAPI, Uvicorn, Pydantic |
| **Optimisation & ET₀** | PuLP (CBC LP solver), `pyfao56` (ASCE / FAO-56 `ascedaily` ET₀), NumPy, Pandas |
| **Weather Integration** | Open-Meteo Forecast API (Indore `22.7196, 75.8577` + offline fallback) |
| **Frontend UI** | React 18, Vite, Tailwind CSS |
| **Motion & Charts** | Framer Motion, Recharts, Lucide React |

---

## Monorepo Structure

```text
AgriBalance/
├── start_demo.bat                   # One-click Windows launcher (Backend :8000 + Frontend :5173)
├── README.md
├── backend/
│   ├── data/
│   │   └── crops.json               # 6 Indore-tuned crops (Wheat, Rice, Soybean, Maize, Jowar, Chickpea)
│   ├── services/
│   │   ├── __init__.py
│   │   ├── water_balance.py         # FAO-56 / pyfao56 ASCE ET0 & Green/Blue water split
│   │   ├── weather.py               # Open-Meteo API + Uncertainty Confidence score
│   │   └── optimizer.py             # PuLP LP solver, comparison_summary, Fallow & Hinglish explainer
│   ├── tests/
│   │   └── test_api.py              # Backend unit & endpoint verification suite
│   ├── main.py                      # CORS-enabled FastAPI app
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api/
    │   │   ├── client.js            # FastAPI fetch client with automatic offline fallback
    │   │   └── mockFallback.js      # Client-side preview fallback when backend is stopped
    │   ├── components/
    │   │   ├── AnimatedNumber.jsx
    │   │   ├── ControlPanel.jsx     # Demo presets, sliders, crop pills, toggles, sensor trigger
    │   │   ├── DashboardCharts.jsx  # Comparison cards, fallow pills, Recharts, Why This Decision
    │   │   ├── HeroHeader.jsx       # Title, weather/confidence pills, Top Navigation Bar
    │   │   ├── KisanChaupalTab.jsx  # Farmer community feed + CUMA resource exchange
    │   │   ├── KpiCards.jsx         # Animated KPI summary row
    │   │   ├── SeedFertilizerTab.jsx# Crop-wise seed & NPK agronomy cards
    │   │   └── WaterSoilPlanTab.jsx # ESP32 sensor card, Aaj ki Salah, Water Share Network
    │   ├── App.jsx
    │   ├── index.css
    │   └── main.jsx
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    └── vite.config.js
```

---

## Quick Start

### Windows One-Click Demo (`start_demo.bat`)

Run **`start_demo.bat`** from the project root:

```bat
start_demo.bat
```

It launches two terminal windows and exposes:
- **Frontend Web App**: `http://localhost:5173`
- **FastAPI Backend**: `http://localhost:8000`
- **Interactive API Docs**: `http://localhost:8000/docs`

### Manual Start Commands

**Backend (`:8000`)**
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

**Frontend (`:5173`)**
```powershell
cd frontend
npm install
npm run dev
```

**Run Verification & Build Checks**
```powershell
# Backend test suite
backend\.venv\Scripts\python.exe backend\tests\test_api.py

# Frontend production build
cd frontend
npm run build
```

---

## Key Assumptions & Limitations

1. **Synthetic Indore/MP Crop Dataset**: Per-acre water requirements (`mm`), cultivation/machinery costs (`₹`), expected yields (`qtl/acre`), and reference prices in `backend/data/crops.json` are calibrated synthetic Malwa benchmarks, not parcel-specific soil lab reports or live procurement contracts.
2. **Cooling-Water / Efficiency Paradox in Protected & Irrigated Farming**: Higher efficiency technologies (such as **Drip Irrigation**, **No-Till moisture retention**, or controlled/protected micro-environments) reduce water lost per acre—which, under pure profit maximisation (`priority = 0`), can induce a rebound ("cooling-water") effect where saved water is reinvested into expanding thirsty acreage rather than lowering total extraction. AgriBalance constrains total extraction via the hard `available_water_mm_acres` quota and provides the `Max Profit ⟷ Max Water Saving` priority slider to steer water savings toward conservation.
3. **Basis Risk in Index Insurance**: The **Index Insurance Shield** assumes parametric payouts trigger cleanly when drought strikes (`93%` gross revenue floor for a `3.5%` input cost premium). Real-world weather-index insurance is subject to **basis risk** (a regional weather station or index threshold may fail to trigger during localized hail, pest loss, or micro-plot moisture deficits).
4. **Simulated IoT Sensor Feed**: The **ESP32 Smart Soil Sensor** telemetry (`INDORE-SOIL-NODE-04`, moisture %, temperature °C, pH) and the `"Simulate Dry Soil Sensor"` dry spike (`46.0% → 18.5%`) are simulated via `POST /api/sensor-telemetry` rather than connected to physical field MQTT hardware.
5. **FAO-56 Reference ET₀ & Simplified Seasonal Factors**: `pyfao56` (`ascedaily`) computes daily ASCE reference `ET0` from 7-day Indore weather metrics, while seasonal crop water and rainfall scenario impacts use multiplicative factors (`-30%` / `+40%` rain) rather than a full multi-month daily soil water balance simulation.

---

## REST API Reference

| Method & Path | Description | Key Parameters / Payload |
| :--- | :--- | :--- |
| `GET /api/health` | Service health check | — |
| `GET /api/crops` | Returns the 6 Indore crop profiles | — |
| `GET /api/weather` | Indore Open-Meteo + `pyfao56` ET₀ + uncertainty confidence (`Low`/`Medium`/`High`) | Query: `?scenario=normal\|drought\|heavy&refresh=false` |
| `POST /api/optimize` | Solves LP crop allocation and returns 3 scenario results (`name`, `short_label`), `comparison_summary`, and trade-off explanations (handles `0` water/`0` budget gracefully with `100%` fallow) | JSON: `total_land_acres` (`land_acres`), `available_water_mm_acres` (`water_mm_ac`), `total_budget_inr` (`budget_inr`), `max_tractor_hours`, `selected_crops`, `no_till`, `drip_irrigation`, `cuma_pooling`, `index_insurance`, `priority`, `crowding_pct`, `weather_scenario` |
| `POST /api/sensor-telemetry` | Simulates a dry-soil IoT spike and returns alert metadata, before/after summary, `crop_deltas`, and replanned `optimization` | JSON: extends `POST /api/optimize` with `sensor_id`, `soil_moisture_pct`, `baseline_moisture_pct`, `soil_temp_c` |
