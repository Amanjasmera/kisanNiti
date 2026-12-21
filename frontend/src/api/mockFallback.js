/** Client-side mock fallback when the FastAPI backend (:8000) is not running yet. */

const LITERS_PER_MM_ACRE = 4046.86;

export const MOCK_CROPS = [
  {
    id: 'wheat',
    name: 'Wheat',
    local_name: 'Gehu',
    season: 'Rabi',
    water_req_mm: 480,
    cost_per_acre_inr: 17500,
    machinery_cost_per_acre_inr: 4800,
    expected_yield_qtl_per_acre: 20.0,
    market_price_per_qtl_inr: 2650,
    tractor_hours_per_acre: 5.5,
    is_drought_resistant: false,
    green_water_share: 0.22,
  },
  {
    id: 'rice',
    name: 'Rice',
    local_name: 'Dhaan',
    season: 'Kharif',
    water_req_mm: 1050,
    cost_per_acre_inr: 22500,
    machinery_cost_per_acre_inr: 5800,
    expected_yield_qtl_per_acre: 20.0,
    market_price_per_qtl_inr: 2850,
    tractor_hours_per_acre: 7.0,
    is_drought_resistant: false,
    green_water_share: 0.50,
  },
  {
    id: 'soybean',
    name: 'Soybean',
    local_name: 'Soya',
    season: 'Kharif',
    water_req_mm: 420,
    cost_per_acre_inr: 13500,
    machinery_cost_per_acre_inr: 4000,
    expected_yield_qtl_per_acre: 9.5,
    market_price_per_qtl_inr: 4800,
    tractor_hours_per_acre: 4.5,
    is_drought_resistant: false,
    green_water_share: 0.78,
  },
  {
    id: 'maize',
    name: 'Maize',
    local_name: 'Makka',
    season: 'Kharif',
    water_req_mm: 490,
    cost_per_acre_inr: 14500,
    machinery_cost_per_acre_inr: 3800,
    expected_yield_qtl_per_acre: 21.0,
    market_price_per_qtl_inr: 2225,
    tractor_hours_per_acre: 4.5,
    is_drought_resistant: false,
    green_water_share: 0.68,
  },
  {
    id: 'jowar',
    name: 'Jowar',
    local_name: 'Sorghum',
    season: 'Kharif',
    water_req_mm: 290,
    cost_per_acre_inr: 9500,
    machinery_cost_per_acre_inr: 2800,
    expected_yield_qtl_per_acre: 10.5,
    market_price_per_qtl_inr: 3250,
    tractor_hours_per_acre: 3.2,
    is_drought_resistant: true,
    green_water_share: 0.85,
  },
  {
    id: 'chickpea',
    name: 'Chickpea',
    local_name: 'Chana',
    season: 'Rabi',
    water_req_mm: 260,
    cost_per_acre_inr: 11500,
    machinery_cost_per_acre_inr: 3200,
    expected_yield_qtl_per_acre: 7.5,
    market_price_per_qtl_inr: 5850,
    tractor_hours_per_acre: 3.5,
    is_drought_resistant: true,
    green_water_share: 0.45,
  },
];

const HERD_EXPOSURE = {
  wheat: 0.95,
  soybean: 1.0,
  rice: 0.85,
  maize: 0.5,
  chickpea: 0.3,
  jowar: 0.12,
};

const CROP_NPK_KG_PER_ACRE = {
  wheat: 88,
  rice: 87,
  soybean: 48,
  maize: 88,
  jowar: 60,
  chickpea: 36,
};

const CROP_SEED_COST_PER_ACRE_INR = {
  wheat: 2200,
  rice: 1800,
  soybean: 3100,
  maize: 2400,
  jowar: 950,
  chickpea: 2800,
};

export const FALLBACK_CITIES = [
  { name: 'Indore', admin1: 'Madhya Pradesh', country: 'India', latitude: 22.7196, longitude: 75.8577, label: 'Indore, Madhya Pradesh, India' },
  { name: 'Bhopal', admin1: 'Madhya Pradesh', country: 'India', latitude: 23.2599, longitude: 77.4126, label: 'Bhopal, Madhya Pradesh, India' },
  { name: 'Dewas', admin1: 'Madhya Pradesh', country: 'India', latitude: 22.9676, longitude: 76.0534, label: 'Dewas, Madhya Pradesh, India' },
  { name: 'Ujjain', admin1: 'Madhya Pradesh', country: 'India', latitude: 23.1765, longitude: 75.7885, label: 'Ujjain, Madhya Pradesh, India' },
  { name: 'Pune', admin1: 'Maharashtra', country: 'India', latitude: 18.5204, longitude: 73.8567, label: 'Pune, Maharashtra, India' },
  { name: 'Nagpur', admin1: 'Maharashtra', country: 'India', latitude: 21.1458, longitude: 79.0882, label: 'Nagpur, Maharashtra, India' },
  { name: 'Jaipur', admin1: 'Rajasthan', country: 'India', latitude: 26.9124, longitude: 75.7873, label: 'Jaipur, Rajasthan, India' },
];

export function mockWeather(scenario = 'normal', location = null) {
  const map = {
    normal: { label: 'Normal Rainfall', rain_multiplier: 1.0, et0_multiplier: 1.0, conf: 'High' },
    drought: { label: 'Low Rainfall (Drought -30% rain)', rain_multiplier: 0.7, et0_multiplier: 1.15, conf: 'Medium' },
    heavy: { label: 'Heavy Rainfall (+40% rain)', rain_multiplier: 1.4, et0_multiplier: 0.9, conf: 'Medium' },
  };
  const sc = map[scenario] || map.normal;
  const lat = Number(location?.lat ?? 22.7196);
  const lon = Number(location?.lon ?? 75.8577);
  const locName = location?.name?.trim() || 'Indore, Madhya Pradesh (Malwa Plateau)';
  const latOffset = Number(((lat - 22.7196) * 0.25).toFixed(1));
  return {
    location: locName,
    coordinates: { lat: Number(lat.toFixed(4)), lon: Number(lon.toFixed(4)), elevation_m: 553.0 },
    source: 'mock_preview_fallback',
    scenario: {
      key: scenario,
      label: sc.label,
      rain_multiplier: sc.rain_multiplier,
      et0_multiplier: sc.et0_multiplier,
    },
    metrics: {
      temperature_c: Number((26.8 + latOffset).toFixed(1)),
      humidity_pct: 52.0,
      rainfall_7d_mm: Number((28.0 * sc.rain_multiplier).toFixed(1)),
      et0_daily_mm: Number((4.0 * sc.et0_multiplier).toFixed(2)),
      pyfao56_et0_daily_mm: Number((4.1 * sc.et0_multiplier).toFixed(2)),
    },
    uncertainty: {
      confidence: sc.conf,
      confidence_score: sc.conf === 'High' ? 0.88 : 0.65,
      summary: `Preview fallback estimate for ${locName} while offline from FastAPI backend.`,
    },
  };
}

function buildScenarioResult({
  id,
  name,
  badge,
  land,
  availWater,
  budget,
  tractorLimit,
  selectedCrops,
  scenarioKey,
  toggles,
  priority,
  crowding,
  maxCropSharePct = 40,
  seasonMode = 'sequential',
  isBaseline,
  soilPenalty = 0,
}) {
  const rainMult = scenarioKey === 'drought' ? 0.7 : scenarioKey === 'heavy' ? 1.4 : 1.0;
  const et0Mult = scenarioKey === 'drought' ? 1.15 : scenarioKey === 'heavy' ? 0.9 : 1.0;

  const econList = selectedCrops.map((c) => {
    const moistureFactor = !isBaseline && toggles.no_till ? 0.85 : 1.0;
    const totalWater = c.water_req_mm * et0Mult * moistureFactor * (1 + soilPenalty);
    const greenShare = Math.min(0.96, Math.max(0.05, c.green_water_share * rainMult * (1 - soilPenalty * 0.6)));
    const greenMm = totalWater * greenShare;
    const rawBlue = Math.max(0, totalWater - greenMm);
    const blueMm = rawBlue * (!isBaseline && toggles.drip_irrigation ? 0.75 : 1.0);
    const machSave = !isBaseline && toggles.cuma_pooling ? c.machinery_cost_per_acre_inr * 0.2 : 0;
    const insPrem = !isBaseline && toggles.index_insurance ? c.cost_per_acre_inr * 0.035 : 0;
    const cost = c.cost_per_acre_inr - machSave + insPrem;

    let yieldMult = 1.0;
    if (scenarioKey === 'drought') yieldMult = c.is_drought_resistant ? 0.94 : 0.78;
    const priceDisc = 0.28 * (crowding / 100) * (HERD_EXPOSURE[c.id] || 0.5);
    const effPrice = c.market_price_per_qtl_inr * (1 - priceDisc);
    let rev = c.expected_yield_qtl_per_acre * yieldMult * effPrice;
    let insPayout = 0;
    if (scenarioKey === 'drought' && !isBaseline && toggles.index_insurance) {
      const floor = c.expected_yield_qtl_per_acre * 0.93 * effPrice;
      if (rev < floor) {
        insPayout = floor - rev;
        rev = floor;
      }
    }
    const tractorHrs = c.tractor_hours_per_acre * (!isBaseline && toggles.cuma_pooling ? 0.9 : 1.0);
    return {
      crop: c,
      greenMm,
      blueMm,
      cost,
      machSave,
      insPayout,
      rev,
      profit: rev - cost,
      tractorHrs,
    };
  });

  const isSequential = seasonMode === 'sequential';
  const grossCapacity = isSequential ? land * 2 : land;
  const maxShareRatio = Math.min(1, Math.max(0.2, Number(maxCropSharePct || 40) / 100));

  let alloc = {};
  econList.forEach((e) => {
    alloc[e.crop.id] = 0;
  });

  if (isBaseline) {
    if (isSequential) {
      const kh = econList.filter((e) => e.crop.season === 'Kharif');
      const rb = econList.filter((e) => e.crop.season === 'Rabi');
      kh.forEach((e) => {
        alloc[e.crop.id] = land / Math.max(1, kh.length);
      });
      rb.forEach((e) => {
        alloc[e.crop.id] = land / Math.max(1, rb.length);
      });
    } else {
      const share = land / Math.max(1, econList.length);
      econList.forEach((e) => {
        alloc[e.crop.id] = share;
      });
    }
  } else {
    const maxProf = Math.max(...econList.map((e) => e.profit), 10000);
    const maxBlue = Math.max(...econList.map((e) => e.blueMm), 400);
    const scoreFn = (e) =>
      (1 - priority) * (e.profit / maxProf) + priority * Math.max(0.05, 1.08 - e.blueMm / maxBlue);
    const groups = isSequential
      ? [
        econList.filter((e) => e.crop.season === 'Kharif'),
        econList.filter((e) => e.crop.season === 'Rabi'),
      ]
      : [econList];
    let remWater = availWater;

    groups.forEach((grp) => {
      if (!grp.length) return;
      let remLand = land;
      let remBudget = budget;
      let remTractor = tractorLimit || 9999;
      let effShare = Math.max(maxShareRatio, 1 / grp.length);
      if (grp.length >= 2 && crowding > 20) {
        effShare = Math.max(1 / grp.length, Math.min(effShare, 1 - 0.5 * (crowding / 100)));
      }
      const cap = land * Math.min(1, effShare);
      const sorted = [...grp].sort((a, b) => scoreFn(b) - scoreFn(a));
      for (const e of sorted) {
        if (remLand <= 0.01) break;
        const maxByWater = e.blueMm > 0 ? remWater / e.blueMm : remLand;
        const maxByBudget = e.cost > 0 ? remBudget / e.cost : remLand;
        const maxByTractor = e.tractorHrs > 0 ? remTractor / e.tractorHrs : remLand;
        const take = Math.max(0, Math.min(remLand, cap, maxByWater, maxByBudget, maxByTractor));
        if (take > 0.01) {
          alloc[e.crop.id] = Number(take.toFixed(2));
          remLand -= take;
          remWater -= take * e.blueMm;
          remBudget -= take * e.cost;
          remTractor -= take * e.tractorHrs;
        }
      }
    });
  }

  let totalGreen = 0;
  let totalBlue = 0;
  let totalCost = 0;
  let totalRev = 0;
  let totalTractor = 0;
  let totalFertilizerKg = 0;
  let totalSeedCostInr = 0;
  let totalMachSave = 0;
  let totalIns = 0;
  let allocatedLand = 0;
  let kharifAlloc = 0;
  let rabiAlloc = 0;
  let kharifCost = 0;
  let rabiCost = 0;
  let kharifTrac = 0;
  let rabiTrac = 0;

  const cropAllocations = econList.map((e) => {
    const ac = alloc[e.crop.id] || 0;
    allocatedLand += ac;
    totalGreen += ac * e.greenMm;
    totalBlue += ac * e.blueMm;
    totalCost += ac * e.cost;
    totalRev += ac * e.rev;
    totalTractor += ac * e.tractorHrs;
    totalFertilizerKg += ac * (CROP_NPK_KG_PER_ACRE[e.crop.id] || 60);
    totalSeedCostInr += ac * (CROP_SEED_COST_PER_ACRE_INR[e.crop.id] || 2200);
    totalMachSave += ac * e.machSave;
    totalIns += ac * e.insPayout;
    if (e.crop.season === 'Kharif') {
      kharifAlloc += ac;
      kharifCost += ac * e.cost;
      kharifTrac += ac * e.tractorHrs;
    } else {
      rabiAlloc += ac;
      rabiCost += ac * e.cost;
      rabiTrac += ac * e.tractorHrs;
    }
    return {
      crop_id: e.crop.id,
      crop_name: e.crop.name,
      local_name: e.crop.local_name,
      season: e.crop.season,
      is_drought_resistant: e.crop.is_drought_resistant,
      acres: Number(ac.toFixed(2)),
      share_pct: land > 0 ? Number(((ac / land) * 100).toFixed(1)) : 0,
      green_water_mm_acres: Number((ac * e.greenMm).toFixed(1)),
      blue_water_mm_acres: Number((ac * e.blueMm).toFixed(1)),
      total_water_mm_acres: Number((ac * (e.greenMm + e.blueMm)).toFixed(1)),
      budget_inr: Math.round(ac * e.cost),
      expected_profit_inr: Math.round(ac * (e.rev - e.cost)),
      tractor_hours: Number((ac * e.tractorHrs).toFixed(1)),
    };
  });

  cropAllocations.sort((a, b) => b.acres - a.acres);
  let unmet = 0;
  let peakCost = isSequential ? Math.max(kharifCost, rabiCost) : totalCost;
  let peakTrac = isSequential ? Math.max(kharifTrac, rabiTrac) : totalTractor;
  let profit = totalRev - totalCost;
  if (isBaseline) {
    const wr = totalBlue > 0 ? Math.min(1, availWater / totalBlue) : 1;
    const br = peakCost > 0 ? Math.min(1, budget / peakCost) : 1;
    const tr = tractorLimit && peakTrac > 0 ? Math.min(1, tractorLimit / peakTrac) : 1;
    const factor = Math.min(wr, br, tr);
    unmet = Number(((1 - factor) * 100).toFixed(1));
    totalRev = totalRev * factor;
    totalCost = isSequential ? Math.min(kharifCost, budget) + Math.min(rabiCost, budget) : Math.min(totalCost, budget);
    peakCost = Math.min(peakCost, budget);
    profit = totalRev - totalCost;
  } else {
    unmet = Number(((Math.max(0, grossCapacity - allocatedLand) / grossCapacity) * 100).toFixed(1));
  }

  const totalWater = totalGreen + totalBlue;
  const greenShare = totalWater > 0 ? Number(((totalGreen / totalWater) * 100).toFixed(1)) : 0;
  const physicalFallow = Number(Math.max(0, land - (isSequential ? Math.max(kharifAlloc, rabiAlloc) : allocatedLand)).toFixed(2));
  const seasonalFallow = Number(Math.max(0, grossCapacity - allocatedLand).toFixed(2));

  return {
    scenario_id: id,
    season_mode: seasonMode,
    physical_land_acres: Number(land.toFixed(2)),
    gross_capacity_acres: Number(grossCapacity.toFixed(2)),
    scenario_name: name,
    scenario_badge: badge,
    allocated_land_acres: Number(allocatedLand.toFixed(2)),
    fallow_land_acres: physicalFallow,
    seasonal_fallow_acres: seasonalFallow,
    total_water_mm_acres: Number(totalWater.toFixed(1)),
    total_water_liters: Math.round(totalWater * LITERS_PER_MM_ACRE),
    green_water_mm_acres: Number(totalGreen.toFixed(1)),
    blue_water_mm_acres: Number(totalBlue.toFixed(1)),
    green_water_liters: Math.round(totalGreen * LITERS_PER_MM_ACRE),
    blue_water_liters: Math.round(totalBlue * LITERS_PER_MM_ACRE),
    green_water_share_pct: greenShare,
    blue_water_share_pct: Number((100 - greenShare).toFixed(1)),
    available_blue_water_mm_acres: Number(availWater.toFixed(1)),
    budget_used_inr: Math.round(peakCost),
    available_budget_inr: Math.round(budget),
    gross_revenue_inr: Math.round(totalRev),
    expected_profit_inr: Math.round(profit),
    tractor_hours_used: Number(totalTractor.toFixed(1)),
    resource_breakdown: {
      tractor_hours_used: Number(totalTractor.toFixed(1)),
      fertilizer_kg_estimated: Number(totalFertilizerKg.toFixed(1)),
      seed_cost_inr: Math.round(totalSeedCostInr),
    },
    insurance_payout_inr: Math.round(totalIns),
    machinery_saved_inr: Math.round(totalMachSave),
    unmet_needs_pct: unmet,
    binding_limits: [],
    season_breakdown: {
      kharif: { allocated_acres: Number(kharifAlloc.toFixed(2)), fallow_acres: Number(Math.max(0, land - kharifAlloc).toFixed(2)) },
      rabi: { allocated_acres: Number(rabiAlloc.toFixed(2)), fallow_acres: Number(Math.max(0, land - rabiAlloc).toFixed(2)) },
    },
    crop_allocations: cropAllocations,
  };
}

export function mockOptimize(params, soilPenalty = 0) {
  const land = Number(params.total_land_acres ?? 5) || 5;
  const water = Number(params.available_water_mm_acres ?? 1800);
  const budget = Number(params.total_budget_inr ?? 75000);
  const tractor = Number(params.max_tractor_hours ?? 28);
  const seasonMode = params.season_mode || 'sequential';
  const maxCropSharePct = Number(params.max_crop_share_pct ?? 40);
  const selectedIds = params.selected_crops?.length ? params.selected_crops : MOCK_CROPS.map((c) => c.id);
  let selected = MOCK_CROPS.filter((c) => selectedIds.includes(c.id));
  if (seasonMode === 'kharif') selected = selected.filter((c) => c.season === 'Kharif');
  if (seasonMode === 'rabi') selected = selected.filter((c) => c.season === 'Rabi');
  if (!selected.length) selected = MOCK_CROPS;
  const toggles = {
    no_till: Boolean(params.no_till),
    drip_irrigation: Boolean(params.drip_irrigation),
    cuma_pooling: Boolean(params.cuma_pooling),
    index_insurance: Boolean(params.index_insurance),
  };
  const priority = Number(params.priority ?? 0.35);
  const crowding = Number(params.crowding_pct ?? 30);
  const weatherKey = params.weather_scenario || 'normal';

  const baseline = buildScenarioResult({
    id: 'baseline',
    name: 'Fixed Baseline (Equal Split)',
    badge: 'Unoptimized Equal Split',
    land,
    availWater: water,
    budget,
    tractorLimit: tractor,
    selectedCrops: selected,
    scenarioKey: weatherKey === 'heavy' ? 'heavy' : 'normal',
    toggles: {},
    priority,
    crowding,
    maxCropSharePct,
    seasonMode,
    isBaseline: true,
    soilPenalty,
  });
  baseline.short_label = 'Fixed Baseline';

  const isHeavy = weatherKey === 'heavy';
  const normal = buildScenarioResult({
    id: 'normal_optimized',
    name: isHeavy ? 'Heavy Rainfall + Standard Budget' : 'Normal Weather + Standard Budget',
    badge: isHeavy ? 'Heavy (+40% Rain)' : 'Normal Rainfall',
    land,
    availWater: water,
    budget,
    tractorLimit: tractor,
    selectedCrops: selected,
    scenarioKey: isHeavy ? 'heavy' : 'normal',
    toggles,
    priority,
    crowding,
    maxCropSharePct,
    seasonMode,
    isBaseline: false,
    soilPenalty,
  });
  normal.short_label = isHeavy ? 'Heavy + Standard' : 'Normal + Standard';

  const droughtTight = buildScenarioResult({
    id: 'drought_tight',
    name: 'Drought + Tight Budget',
    badge: 'Drought (-30% Rain) & -20% Budget',
    land,
    availWater: water * 0.75,
    budget: budget * 0.8,
    tractorLimit: tractor,
    selectedCrops: selected,
    scenarioKey: 'drought',
    toggles,
    priority: Math.max(priority, 0.45),
    crowding,
    maxCropSharePct,
    seasonMode,
    isBaseline: false,
    soilPenalty,
  });
  droughtTight.short_label = 'Drought + Tight';

  const topNames = normal.crop_allocations
    .filter((c) => c.acres > 0.05)
    .slice(0, 3)
    .map((c) => `${c.crop_name} (${c.acres} ac)`)
    .join(', ');

  const marketWarning =
    crowding >= 30
      ? `Market Saturation Warning (${crowding}% regional crowding): Heavy planting of popular crops can depress Indore mandi prices. Diversified into resilient pulses/millets.`
      : null;

  const fallowTarget = droughtTight.fallow_land_acres >= 0.05 ? droughtTight : normal;
  const fallowNote =
    fallowTarget.fallow_land_acres >= 0.05
      ? `Why ${fallowTarget.fallow_land_acres.toFixed(2)} ac Left Fallow (${fallowTarget.scenario_name}): Leaving part of the field fallow prevents spreading scarce irrigation water too thin, protecting the remaining ${fallowTarget.allocated_land_acres.toFixed(2)} ac from total crop failure.`
      : null;

  const fallbackLoc =
    params?.lat != null && params?.lon != null
      ? { lat: params.lat, lon: params.lon, name: params.location_name || 'Detected Location' }
      : null;
  const locShort = fallbackLoc?.name ? String(fallbackLoc.name).split(',')[0].trim() : 'Indore';

  return {
    _mockFallback: true,
    inputs: { ...params, total_land_acres: land, soil_moisture_penalty: soilPenalty },
    weather: mockWeather(weatherKey, fallbackLoc),
    scenarios: { baseline, normal, drought_tight: droughtTight },
    comparison: [baseline, normal, droughtTight],
    comparison_summary: {
      water_saved_vs_baseline_mm_ac: Number((baseline.blue_water_mm_acres - normal.blue_water_mm_acres).toFixed(1)),
      extra_profit_vs_baseline_inr: Math.round(normal.expected_profit_inr - baseline.expected_profit_inr),
      unmet_needs_reduction_pct: Number((baseline.unmet_needs_pct - normal.unmet_needs_pct).toFixed(1)),
    },
    explanation: {
      headline: `Optimal ${locShort} Plan: ${topNames}`,
      hinglish_summary: `Normal mausam mein ${topNames} lagane se ₹${normal.expected_profit_inr.toLocaleString('en-IN')} kamai aur ${normal.green_water_share_pct}% barish ka fayda milega.`,
      bullets: [
        `Unmet Needs reduced from ${baseline.unmet_needs_pct}% (Fixed Baseline) to ${normal.unmet_needs_pct}% through smart crop allocation.`,
        ...(marketWarning ? [marketWarning] : []),
        ...(fallowNote ? [fallowNote] : []),
      ],
      market_saturation_warning: marketWarning,
      fallow_land_note: fallowNote,
      crop_shift_summary: normal.crop_allocations.map((opt) => {
        const base = baseline.crop_allocations.find((b) => b.crop_id === opt.crop_id);
        return {
          crop_id: opt.crop_id,
          crop_name: opt.crop_name,
          baseline_acres: base?.acres || 0,
          optimized_acres: opt.acres,
          delta_acres: Number((opt.acres - (base?.acres || 0)).toFixed(2)),
        };
      }),
    },
  };
}

export function mockSensorTelemetry(params) {
  const before = mockOptimize(params, 0);
  const stressed = mockOptimize(
    {
      ...params,
      available_water_mm_acres: (Number(params.available_water_mm_acres) || 1800) * 0.78,
      priority: Math.max(Number(params.priority ?? 0.35), 0.55),
    },
    0.32
  );
  const deltas = stressed.scenarios.normal.crop_allocations
    .map((after) => {
      const prev = before.scenarios.normal.crop_allocations.find((b) => b.crop_id === after.crop_id);
      return {
        crop_id: after.crop_id,
        crop_name: after.crop_name,
        before_acres: prev?.acres || 0,
        after_acres: after.acres,
        delta_acres: Number((after.acres - (prev?.acres || 0)).toFixed(2)),
      };
    })
    .filter((d) => Math.abs(d.delta_acres) >= 0.05 || d.after_acres > 0 || d.before_acres > 0);

  return {
    _mockFallback: true,
    telemetry: {
      sensor_id: 'INDORE-SOIL-NODE-04',
      location: 'Indore Field Plot A (Black Cotton Soil)',
      alert_level: 'CRITICAL_DRY_SPIKE',
      soil_moisture_pct: 18.5,
      baseline_moisture_pct: 46.0,
      moisture_drop_pct: 27.5,
      soil_temp_c: 34.8,
      message:
        'Dry-soil spike detected at INDORE-SOIL-NODE-04: moisture fell from 46.0% to 18.5%. Replanned acres toward water-resilient crops.',
    },
    crop_deltas: deltas,
    optimization: stressed,
  };
}

