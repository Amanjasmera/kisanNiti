import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Droplets,
  IndianRupee,
  LandPlot,
  Leaf,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Tractor,
  Users,
  Waves,
} from 'lucide-react';

function ToggleSwitch({ checked, onChange, icon: Icon, label, badge, accent = 'emerald' }) {
  const activeBg =
    accent === 'sky'
      ? 'bg-sky-600'
      : accent === 'amber'
      ? 'bg-amber-600'
      : 'bg-emerald-600';

  return (
    <motion.button
      type="button"
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.99 }}
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
      className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all ${
        checked
          ? 'border-emerald-200 bg-emerald-50/60 shadow-sm'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
            checked ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
          }`}
        >
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-800 leading-tight">{label}</p>
          {badge && <p className="mt-0.5 text-[11px] text-slate-500">{badge}</p>}
        </div>
      </div>

      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked ? activeBg : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-1'
          }`}
        />
      </span>
    </motion.button>
  );
}

export const DEMO_PRESETS = [
  {
    id: 'normal_season',
    label: 'Normal Season (5 ac, ₹1L)',
    badge: 'Balanced Baseline vs LP',
    params: {
      total_land_acres: 5.0,
      available_water_mm_acres: 1800,
      total_budget_inr: 100000,
      max_tractor_hours: 30,
      selected_crops: ['wheat', 'rice', 'soybean', 'maize', 'jowar', 'chickpea'],
      no_till: false,
      drip_irrigation: false,
      cuma_pooling: false,
      index_insurance: false,
      priority: 0.30,
      crowding_pct: 20,
      max_crop_share_pct: 40,
      season_mode: 'sequential',
      weather_scenario: 'normal',
    },
  },
  {
    id: 'tight_drought',
    label: 'Tight Drought (5 ac, 600 mm-ac, ₹1L)',
    badge: 'Fallow Safeguard + Water Crunch',
    params: {
      total_land_acres: 5.0,
      available_water_mm_acres: 600,
      total_budget_inr: 100000,
      max_tractor_hours: 30,
      selected_crops: ['wheat', 'rice', 'soybean', 'maize', 'jowar', 'chickpea'],
      no_till: false,
      drip_irrigation: false,
      cuma_pooling: false,
      index_insurance: false,
      priority: 0.45,
      crowding_pct: 40,
      max_crop_share_pct: 40,
      season_mode: 'sequential',
      weather_scenario: 'drought',
    },
  },
  {
    id: 'high_crowding',
    label: 'High Crowding Glut (80% Wheat/Soybean)',
    badge: 'Anti-Herd Market Saturation',
    params: {
      total_land_acres: 5.0,
      available_water_mm_acres: 2200,
      total_budget_inr: 100000,
      max_tractor_hours: 32,
      selected_crops: ['wheat', 'rice', 'soybean', 'maize', 'jowar', 'chickpea'],
      no_till: false,
      drip_irrigation: false,
      cuma_pooling: false,
      index_insurance: false,
      priority: 0.25,
      crowding_pct: 80,
      max_crop_share_pct: 40,
      season_mode: 'sequential',
      weather_scenario: 'normal',
    },
  },
];

export default function ControlPanel({
  crops,
  params,
  activePresetId,
  onApplyPreset,
  onChange,
  onToggleCrop,
  onRunOptimize,
  onSimulateSensor,
  isOptimizing,
  isSimulatingSensor,
}) {
  const [collapsed, setCollapsed] = useState(false);

  const waterLakhLiters = ((params.available_water_mm_acres * 4046.86) / 100000).toFixed(1);

  return (
    <motion.aside
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="min-w-0 rounded-2xl border border-slate-200/90 bg-white shadow-sm"
    >
      {/* Card Header (Collapsible on Mobile) */}
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <SlidersHorizontal className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Farm Resources &amp; Practices
            </h2>
            <p className="text-[11px] text-slate-500">
              Adjust inputs, practices &amp; market risk
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 lg:hidden"
        >
          {collapsed ? (
            <>
              Expand <ChevronDown className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Collapse <ChevronUp className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      <div className={`${collapsed ? 'hidden lg:block' : 'block'} space-y-4 p-4`}>
        {/* 0. One-Click Demo Presets for Live Judging */}
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-2.5">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
            One-Click Demo Presets
          </p>
          <div className="space-y-1.5">
            {DEMO_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <motion.button
                  key={preset.id}
                  type="button"
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.99 }}
                  disabled={isOptimizing || isSimulatingSensor}
                  onClick={() => onApplyPreset(preset)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-all ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-emerald-300 hover:bg-emerald-50/50'
                  }`}
                >
                  <span className="text-[11px] font-bold leading-tight">{preset.label}</span>
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    Demo
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* 1. Resource Sliders + Numeric Inputs */}
        <div className="space-y-3.5">
          {/* Land (acres) */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-700">
                <LandPlot className="h-3.5 w-3.5 text-emerald-600" />
                Total Land (Acres)
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={50}
                  step={0.5}
                  value={params.total_land_acres}
                  onChange={(e) =>
                    onChange('total_land_acres', Math.max(0.5, Number(e.target.value) || 1))
                  }
                  className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
                <span className="text-[11px] font-medium text-slate-500">ac</span>
              </div>
            </div>
            <input
              type="range"
              min={1}
              max={25}
              step={0.5}
              value={Math.min(25, params.total_land_acres)}
              onChange={(e) => onChange('total_land_acres', Number(e.target.value))}
              className="agri-slider mt-2.5 w-full"
            />
          </div>

          {/* Available Water */}
          <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Droplets className="h-3.5 w-3.5 text-sky-600" />
                Available Water
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={100}
                  max={10000}
                  step={50}
                  value={params.available_water_mm_acres}
                  onChange={(e) =>
                    onChange('available_water_mm_acres', Math.max(100, Number(e.target.value) || 100))
                  }
                  className="w-20 rounded-lg border border-sky-200 bg-white px-2 py-1 text-right text-xs font-bold text-sky-900 focus:border-sky-600 focus:outline-none"
                />
                <span className="text-[11px] font-medium text-sky-700">mm-ac</span>
              </div>
            </div>
            <input
              type="range"
              min={300}
              max={5000}
              step={50}
              value={Math.min(5000, params.available_water_mm_acres)}
              onChange={(e) => onChange('available_water_mm_acres', Number(e.target.value))}
              className="agri-slider agri-slider-sky mt-2.5 w-full"
            />
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-sky-700">
              <span>Irrigation quota (Blue Water)</span>
              <span className="font-semibold">≈ {waterLakhLiters} Lakh Liters</span>
            </div>
          </div>

          {/* Budget (INR) */}
          <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-700">
                <IndianRupee className="h-3.5 w-3.5 text-amber-600" />
                Total Budget (INR)
              </label>
              <div className="flex items-center gap-1">
                <span className="text-xs font-semibold text-amber-700">₹</span>
                <input
                  type="number"
                  min={5000}
                  max={500000}
                  step={2500}
                  value={params.total_budget_inr}
                  onChange={(e) =>
                    onChange('total_budget_inr', Math.max(5000, Number(e.target.value) || 5000))
                  }
                  className="w-24 rounded-lg border border-amber-200 bg-white px-2 py-1 text-right text-xs font-bold text-amber-900 focus:border-amber-600 focus:outline-none"
                />
              </div>
            </div>
            <input
              type="range"
              min={15000}
              max={250000}
              step={2500}
              value={Math.min(250000, params.total_budget_inr)}
              onChange={(e) => onChange('total_budget_inr', Number(e.target.value))}
              className="agri-slider agri-slider-amber mt-2.5 w-full"
            />
          </div>

          {/* Tractor Hours */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Tractor className="h-3.5 w-3.5 text-slate-600" />
                Tractor / Machinery Hours
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={4}
                  max={200}
                  step={1}
                  value={params.max_tractor_hours}
                  onChange={(e) =>
                    onChange('max_tractor_hours', Math.max(4, Number(e.target.value) || 4))
                  }
                  className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
                <span className="text-[11px] font-medium text-slate-500">hrs</span>
              </div>
            </div>
            <input
              type="range"
              min={6}
              max={80}
              step={1}
              value={Math.min(80, params.max_tractor_hours)}
              onChange={(e) => onChange('max_tractor_hours', Number(e.target.value))}
              className="agri-slider mt-2.5 w-full"
            />
          </div>
        </div>

        {/* 2. Season Mode Selector + Crop Selector Pills */}
        <div>
          <div className="mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Cropping Season Window
            </h3>
            <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {[
                { id: 'sequential', label: 'Kharif + Rabi' },
                { id: 'kharif', label: 'Kharif Only' },
                { id: 'rabi', label: 'Rabi Only' },
              ].map((sOpt) => {
                const active = (params.season_mode || 'sequential') === sOpt.id;
                return (
                  <button
                    key={sOpt.id}
                    type="button"
                    onClick={() => onChange('season_mode', sOpt.id)}
                    className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition-all ${
                      active
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    {sOpt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Select Eligible Crops
            </h3>
            <span className="text-[11px] font-medium text-slate-500">
              {params.selected_crops.length}/{crops.length} active
            </span>
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {crops.map((crop) => {
              const selected = params.selected_crops.includes(crop.id);
              const seasonMismatch =
                (params.season_mode === 'kharif' && crop.season !== 'Kharif') ||
                (params.season_mode === 'rabi' && crop.season !== 'Rabi');
              const pillLabel =
                crop.id === 'chickpea'
                  ? 'Chana'
                  : crop.id === 'jowar'
                  ? 'Jowar'
                  : crop.name;
              return (
                <motion.button
                  key={crop.id}
                  type="button"
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => onToggleCrop(crop.id)}
                  className={`flex flex-col rounded-xl border p-2.5 text-left transition-all ${
                    seasonMismatch
                      ? 'border-slate-200 bg-slate-50 opacity-45'
                      : selected
                      ? 'border-emerald-500 bg-emerald-50/70 shadow-sm ring-1 ring-emerald-500/20'
                      : 'border-slate-200 bg-white opacity-65 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-900">{pillLabel}</span>
                    {crop.is_drought_resistant ? (
                      <span
                        title="Drought Resilient"
                        className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800"
                      >
                        <Leaf className="h-2.5 w-2.5" /> Hardy
                      </span>
                    ) : (
                      <span className="text-[9px] font-semibold uppercase text-slate-400">
                        {crop.season}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-sky-100/80 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
                      {crop.water_req_mm} mm
                    </span>
                    <span className="rounded-md bg-amber-100/80 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                      ₹{(crop.cost_per_acre_inr / 1000).toFixed(1)}k/ac
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* 3. Smart Practice Toggles */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Sustainable Practice Toggles
          </h3>
          <ToggleSwitch
            checked={params.no_till}
            onChange={(val) => onChange('no_till', val)}
            icon={Leaf}
            label="No-Till Farming (Moisture Save)"
            badge="Conserves ~15% soil moisture"
          />
          <ToggleSwitch
            checked={params.drip_irrigation}
            onChange={(val) => onChange('drip_irrigation', val)}
            icon={Waves}
            label="Drip Irrigation"
            badge="Cuts blue irrigation water ~25%"
            accent="sky"
          />
          <ToggleSwitch
            checked={params.cuma_pooling}
            onChange={(val) => onChange('cuma_pooling', val)}
            icon={Users}
            label="CUMA Cooperative Sharing (-20% Cost)"
            badge="Cuts machinery cost 20% & tractor hrs 10%"
          />
          <ToggleSwitch
            checked={params.index_insurance}
            onChange={(val) => onChange('index_insurance', val)}
            icon={ShieldCheck}
            label="Index Insurance Shield (Drought Cap)"
            badge="Caps drought yield/income loss"
            accent="amber"
          />
        </div>

        {/* 4. Priority Slider & Regional Crowding Slider */}
        <div className="space-y-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
              <span>Goal Priority</span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-slate-200">
                {params.priority <= 0.3
                  ? 'Profit Focus'
                  : params.priority >= 0.7
                  ? 'Water Saver'
                  : 'Balanced'}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={params.priority}
              onChange={(e) => onChange('priority', Number(e.target.value))}
              className="agri-slider mt-2 w-full"
            />
            <div className="mt-1 flex items-center justify-between text-[11px] font-medium text-slate-500">
              <span>Max Profit</span>
              <span>⟷</span>
              <span className="text-sky-700">Max Water Saving</span>
            </div>
          </div>

          <div className="border-t border-slate-200/70 pt-3">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-800">
              <span>Max Share Per Crop (%)</span>
              <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                {params.max_crop_share_pct ?? 40}%
              </span>
            </div>
            <input
              type="range"
              min={25}
              max={100}
              step={5}
              value={params.max_crop_share_pct ?? 40}
              onChange={(e) => onChange('max_crop_share_pct', Number(e.target.value))}
              className="agri-slider mt-2 w-full"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Caps any single crop per season (default 40%) to prevent risky monoculture.
            </p>
          </div>

          <div className="border-t border-slate-200/70 pt-3 min-w-0">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-800">
              <span className="min-w-0 break-words">Neighbouring Farmers Planting Same Crop (%)</span>
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                {params.crowding_pct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={params.crowding_pct}
              onChange={(e) => onChange('crowding_pct', Number(e.target.value))}
              className="agri-slider agri-slider-amber mt-2 w-full"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Anti-Herd protection lowers crowded mandi price expectations to encourage crop diversity.
            </p>
          </div>
        </div>

        {/* 5. Action Buttons */}
        <div className="space-y-2.5 pt-1">
          <motion.button
            type="button"
            whileHover={{ scale: 1.015, y: -1 }}
            whileTap={{ scale: 0.985 }}
            onClick={onRunOptimize}
            disabled={isOptimizing || isSimulatingSensor}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isOptimizing ? (
              <>
                <Sparkles className="h-4 w-4 animate-spin" />
                Optimising Farm Plan...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                Run Optimisation
              </>
            )}
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.985 }}
            onClick={onSimulateSensor}
            disabled={isOptimizing || isSimulatingSensor}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-800 transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-70"
          >
            <Activity className={`h-4 w-4 ${isSimulatingSensor ? 'animate-pulse' : ''}`} />
            {isSimulatingSensor
              ? 'Reading Soil Spike & Replanning...'
              : 'Simulate Dry Soil Sensor'}
          </motion.button>
        </div>
      </div>
    </motion.aside>
  );
}

