import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  Award,
  CheckCircle2,
  Droplets,
  Lightbulb,
  MessageSquareHeart,
  PieChart as PieChartIcon,
  Plus,
  RotateCcw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';

const CROP_COLORS = {
  wheat: '#d97706',
  rice: '#0284c7',
  soybean: '#059669',
  maize: '#eab308',
  jowar: '#0d9488',
  chickpea: '#65a30d',
};

const CROP_LABELS = {
  wheat: 'Wheat',
  rice: 'Rice',
  soybean: 'Soybean',
  maize: 'Maize',
  jowar: 'Jowar',
  chickpea: 'Chickpea (Chana)',
};

const CROP_BADGE_COLORS = {
  wheat: 'bg-amber-50 text-amber-800 border-amber-200',
  rice: 'bg-sky-50 text-sky-800 border-sky-200',
  soybean: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  maize: 'bg-yellow-50 text-yellow-800 border-yellow-200',
  jowar: 'bg-teal-50 text-teal-800 border-teal-200',
  chickpea: 'bg-lime-50 text-lime-800 border-lime-200',
};

const scenarioGridVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const scenarioCardVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, ease: 'easeOut' },
  },
};

function formatCurrency(val) {
  return `₹${Math.round(Number(val) || 0).toLocaleString('en-IN')}`;
}

function isDroughtScenario(sc) {
  if (!sc || sc.isCustom) return false;
  return (
    sc.scenario_id === 'drought_tight' ||
    sc.scenario_id === 'drought_tight_budget' ||
    sc.scenario_name?.toLowerCase().includes('drought') ||
    sc.scenario_badge?.toLowerCase().includes('drought')
  );
}

function getColumnTitle(sc) {
  if (sc.isCustom) return sc.scenario_name;
  if (sc.name) return sc.name;
  if (sc.scenario_id === 'baseline') return 'Fixed Baseline (Equal Split)';
  if (isDroughtScenario(sc)) return 'Drought + Tight Budget';
  if (sc.scenario_name?.toLowerCase().includes('heavy')) return 'Heavy Rainfall + Standard Budget';
  return 'Normal Weather + Standard Budget';
}

function getShortChartName(sc) {
  if (sc.isCustom) return sc.scenario_name.slice(0, 16);
  if (sc.short_label) return sc.short_label;
  if (sc.scenario_id === 'baseline') return 'Fixed Baseline';
  if (isDroughtScenario(sc)) return 'Drought + Tight';
  if (sc.scenario_name?.toLowerCase().includes('heavy')) return 'Heavy + Standard';
  return 'Normal + Standard';
}

function DonutTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur-sm">
      <p className="font-bold text-slate-900">{item.name}</p>
      <p className="mt-0.5 font-semibold text-emerald-700">
        {item.value.toFixed(2)} acres ({item.pctShare}%)
      </p>
    </div>
  );
}

export default function DashboardCharts({
  section = 'all',
  optimization,
  params,
  focusedScenarioKey,
  customScenarios,
  onAddCustomScenario,
  onRemoveCustomScenario,
  addingCustom,
  sensorResult,
  onClearSensor,
}) {
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [donutScenarioId, setDonutScenarioId] = useState('normal_optimized');
  const [customDraft, setCustomDraft] = useState({
    name: 'Drip + Water Saver',
    weather_scenario: 'drought',
    water_pct: 85,
    budget_pct: 90,
    priority: 0.65,
    no_till: true,
    drip_irrigation: true,
    cuma_pooling: true,
    index_insurance: true,
  });

  if (!optimization) return null;

  const { comparison, comparison_summary, explanation, scenarios } = optimization;
  const allScenarios = [...(comparison || []), ...(customScenarios || [])];
  const baselineScenario = allScenarios.find((s) => s.scenario_id === 'baseline') || allScenarios[0];
  const normalScenario = scenarios?.normal || allScenarios[1] || allScenarios[0];

  // Compute dynamic winner badges across all columns
  const maxProfitVal = Math.max(...allScenarios.map((s) => s.expected_profit_inr || 0));
  const feasibleScenarios = allScenarios.filter((s) => (s.allocated_land_acres || 0) > 0);
  const minBlueWaterVal = feasibleScenarios.length
    ? Math.min(...feasibleScenarios.map((s) => s.blue_water_mm_acres || 0))
    : 0;
  const minUnmetVal = Math.min(...allScenarios.map((s) => s.unmet_needs_pct ?? 100));

  // Top summary comparisons from backend comparison_summary (with fallback)
  const waterSavedVsBase = Math.round(
    comparison_summary?.water_saved_vs_baseline_mm_ac ??
    (baselineScenario?.blue_water_mm_acres || 0) - (normalScenario?.blue_water_mm_acres || 0)
  );
  const extraProfitVsBase = Math.round(
    comparison_summary?.extra_profit_vs_baseline_inr ??
    (normalScenario?.expected_profit_inr || 0) - (baselineScenario?.expected_profit_inr || 0)
  );
  const unmetReductionVsBase = Number(
    (
      comparison_summary?.unmet_needs_reduction_pct ??
      (baselineScenario?.unmet_needs_pct || 0) - (normalScenario?.unmet_needs_pct || 0)
    ).toFixed(1)
  );

  // Chart 1: Grouped Bar Chart for Green Rainwater vs Blue Irrigation Water across all scenarios
  const waterChartData = allScenarios.map((sc) => ({
    name: getShortChartName(sc),
    greenWater: Math.round(sc.green_water_mm_acres || 0),
    blueWater: Math.round(sc.blue_water_mm_acres || 0),
  }));

  // Chart 2: Stacked Bar Chart for exact recommended Crop Allocation (in acres) per scenario
  const cropAllocationBarData = allScenarios.map((sc) => {
    const row = { name: getShortChartName(sc) };
    Object.keys(CROP_COLORS).forEach((cid) => {
      const found = (sc.crop_allocations || []).find((c) => c.crop_id === cid);
      row[cid] = found ? Number(found.acres.toFixed(2)) : 0;
    });
    return row;
  });

  // Donut Chart data for selected scenario
  const fallbackDonutTarget =
    focusedScenarioKey === 'drought_tight'
      ? 'drought_tight'
      : focusedScenarioKey === 'baseline'
        ? 'baseline'
        : 'normal_optimized';
  const activeDonutScenario =
    allScenarios.find((s) => s.scenario_id === donutScenarioId) ||
    allScenarios.find((s) =>
      fallbackDonutTarget === 'drought_tight'
        ? isDroughtScenario(s)
        : s.scenario_id === fallbackDonutTarget
    ) ||
    allScenarios[1] ||
    allScenarios[0];

  const totalDonutLand = Math.max(
    0.1,
    Number(activeDonutScenario?.gross_capacity_acres || params.total_land_acres) || 5.0
  );
  const donutData = (activeDonutScenario?.crop_allocations || [])
    .filter((c) => c.acres > 0.01)
    .map((c) => ({
      name: CROP_LABELS[c.crop_id] || c.crop_name,
      cropId: c.crop_id,
      value: Number(c.acres.toFixed(2)),
      pctShare: ((c.acres / totalDonutLand) * 100).toFixed(1),
    }));
  const donutFallow = activeDonutScenario?.seasonal_fallow_acres ?? activeDonutScenario?.fallow_land_acres ?? 0;
  if (donutFallow > 0.05 && activeDonutScenario.scenario_id !== 'baseline') {
    donutData.push({
      name: 'Left Fallow (Water Saved)',
      cropId: 'fallow',
      value: Number(donutFallow.toFixed(2)),
      pctShare: ((donutFallow / totalDonutLand) * 100).toFixed(1),
    });
  }

  const handleSubmitCustom = async (e) => {
    e.preventDefault();
    await onAddCustomScenario(customDraft);
    setShowCustomForm(false);
  };

  const showScenarios = section === 'all' || section === 'scenarios';
  const showAnalytics = section === 'all' || section === 'analytics';

  const gridColsClass =
    allScenarios.length <= 3
      ? 'grid-cols-1 md:grid-cols-3'
      : 'grid-cols-1 md:grid-cols-2 2xl:grid-cols-3';

  return (
    <div className="min-w-0 space-y-6">
      {/* Live Dry-Soil IoT Sensor Replan Alert */}
      {showScenarios && (
      <AnimatePresence>
        {sensorResult && (
          <motion.section
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35 }}
            className="rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-white to-emerald-50 p-4 shadow-sm"
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm">
                  <Activity className="h-5 w-5 animate-pulse" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-800">
                      {sensorResult.telemetry.alert_level}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      Sensor {sensorResult.telemetry.sensor_id} &bull; Moisture{' '}
                      <strong className="text-amber-700">
                        {sensorResult.telemetry.baseline_moisture_pct}% →{' '}
                        {sensorResult.telemetry.soil_moisture_pct}%
                      </strong>{' '}
                      &bull; Soil Temp {sensorResult.telemetry.soil_temp_c}°C
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    {sensorResult.telemetry.message}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClearSensor}
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 lg:self-center"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Sensor Spike
              </button>
            </div>

            {sensorResult.crop_deltas?.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-amber-200/70 pt-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Live Acreage Replan:
                </span>
                {sensorResult.crop_deltas.map((d) => (
                  <span
                    key={d.crop_id}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${d.delta_acres > 0
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : d.delta_acres < 0
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                  >
                    {d.crop_name}: {d.before_acres} <ArrowRight className="h-3 w-3" />{' '}
                    {d.after_acres} ac ({d.delta_acres > 0 ? `+${d.delta_acres}` : d.delta_acres})
                  </span>
                ))}
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>
      )}

      {/* 1. Scenario Comparison Cards (Equal Height items-stretch + Single Plus Button) */}
      {showScenarios && (
      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-bold text-slate-900">
              Scenario Comparison Cards
            </h2>
            <p className="text-xs text-slate-500">
              Side-by-side comparison showing Unmet Needs (%) dropping from Fixed Baseline to PuLP Optimised plans
            </p>
          </div>
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            disabled={customScenarios.length >= 2 || addingCustom}
            onClick={() => setShowCustomForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>
              {customScenarios.length >= 2
                ? 'Max 5 Scenarios Added'
                : `Add Custom Scenario (${allScenarios.length}/5)`}
            </span>
          </motion.button>
        </div>

        {/* Custom Scenario Builder Drawer */}
        <AnimatePresence>
          {showCustomForm && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handleSubmitCustom}
              className="overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Configure Custom Scenario (Column {allScenarios.length + 1})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCustomForm(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    Scenario Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={28}
                    value={customDraft.name}
                    onChange={(e) =>
                      setCustomDraft((d) => ({ ...d, name: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    Weather
                  </label>
                  <select
                    value={customDraft.weather_scenario}
                    onChange={(e) =>
                      setCustomDraft((d) => ({ ...d, weather_scenario: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="normal">Normal Rainfall</option>
                    <option value="drought">Drought (-30% Rain)</option>
                    <option value="heavy">Heavy (+40% Rain)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    Water Quota (% of current)
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={200}
                    value={customDraft.water_pct}
                    onChange={(e) =>
                      setCustomDraft((d) => ({ ...d, water_pct: Number(e.target.value) || 100 }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    Budget (% of current)
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={200}
                    value={customDraft.budget_pct}
                    onChange={(e) =>
                      setCustomDraft((d) => ({ ...d, budget_pct: Number(e.target.value) || 100 }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    Water Saver Priority ({Math.round(customDraft.priority * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={customDraft.priority}
                    onChange={(e) =>
                      setCustomDraft((d) => ({ ...d, priority: Number(e.target.value) }))
                    }
                    className="agri-slider mt-2.5 w-full"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-700">
                  {[
                    ['no_till', 'No-Till'],
                    ['drip_irrigation', 'Drip'],
                    ['cuma_pooling', 'CUMA (-20% Cost)'],
                    ['index_insurance', 'Index Insurance'],
                  ].map(([k, lbl]) => (
                    <label key={k} className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={customDraft[k]}
                        onChange={(e) =>
                          setCustomDraft((d) => ({ ...d, [k]: e.target.checked }))
                        }
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      {lbl}
                    </label>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={addingCustom}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {addingCustom ? 'Solving LP...' : 'Add Scenario Column'}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Responsive Equal-Height 3-to-5 Column Grid */}
        <motion.div
          variants={scenarioGridVariants}
          initial="hidden"
          animate="visible"
          className={`grid min-w-0 items-stretch gap-4 ${gridColsClass}`}
        >
          {allScenarios.map((sc) => {
            const isDrought = isDroughtScenario(sc);
            const isBaseline = sc.scenario_id === 'baseline';
            const isCustom = Boolean(sc.isCustom);
            const topCrops = (sc.crop_allocations || []).filter((c) => c.acres > 0.05);

            const isTopProfit = sc.expected_profit_inr === maxProfitVal && maxProfitVal > 0;
            const isWinnerCard = !isBaseline && isTopProfit;
            const isLowestWater =
              !isBaseline &&
              sc.allocated_land_acres > 0 &&
              Math.abs((sc.blue_water_mm_acres || 0) - minBlueWaterVal) < 0.5;
            const isLowestUnmet =
              !isBaseline && Math.abs((sc.unmet_needs_pct ?? 0) - minUnmetVal) < 0.1;

            const unmetDrop = baselineScenario
              ? Number((baselineScenario.unmet_needs_pct - sc.unmet_needs_pct).toFixed(1))
              : 0;

            return (
              <motion.div
                key={sc.scenario_id}
                variants={scenarioCardVariants}
                whileHover={{ y: -3 }}
                animate={
                  isWinnerCard
                    ? {
                      boxShadow: [
                        '0 4px 16px rgba(5, 150, 105, 0.08)',
                        '0 8px 24px rgba(5, 150, 105, 0.22)',
                        '0 4px 16px rgba(5, 150, 105, 0.08)',
                      ],
                    }
                    : undefined
                }
                transition={
                  isWinnerCard
                    ? { boxShadow: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' } }
                    : undefined
                }
                className={`relative flex h-full min-w-0 flex-col justify-between rounded-2xl border p-4 transition-colors ${
                  isBaseline
                    ? 'border-slate-300/90 bg-slate-50/80 shadow-sm'
                    : isWinnerCard
                      ? 'border-emerald-500 bg-white ring-1 ring-emerald-500/25 shadow-md'
                      : isDrought
                        ? 'border-amber-200 bg-white ring-1 ring-amber-500/10 shadow-sm'
                        : isCustom
                          ? 'border-sky-200 bg-white ring-1 ring-sky-500/10 shadow-sm'
                          : 'border-emerald-300 bg-white ring-1 ring-emerald-500/15 shadow-sm'
                  }`}
              >
                <div className="min-w-0">
                  {/* Header + Winner Badges */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span
                        className={`inline-block max-w-full break-words rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isBaseline
                            ? 'bg-slate-200/80 text-slate-700'
                            : isDrought
                              ? 'bg-amber-100 text-amber-800'
                              : isCustom
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-emerald-100 text-emerald-800'
                          }`}
                      >
                        {sc.scenario_badge}
                      </span>
                      <h3 className="mt-1.5 break-words font-display text-sm font-bold text-slate-900">
                        {getColumnTitle(sc)}
                      </h3>
                    </div>

                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => onRemoveCustomScenario(sc.scenario_id)}
                        title="Remove custom scenario"
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Winner Badges Row with subtle hover lift */}
                  <div className="mt-2 flex flex-wrap gap-1 min-h-[22px]">
                    {isTopProfit && (
                      <motion.span
                        whileHover={{ scale: 1.05, y: -1 }}
                        className="inline-flex cursor-default items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm"
                      >
                        <Award className="h-3 w-3" /> Top Profit Winner
                      </motion.span>
                    )}
                    {isLowestWater && (
                      <motion.span
                        whileHover={{ scale: 1.05, y: -1 }}
                        className="inline-flex cursor-default items-center gap-1 rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm"
                      >
                        <Droplets className="h-3 w-3" /> Best Water Saver
                      </motion.span>
                    )}
                    {isLowestUnmet && sc.unmet_needs_pct === 0 && (
                      <motion.span
                        whileHover={{ scale: 1.05, y: -1 }}
                        className="inline-flex cursor-default items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200"
                      >
                        <CheckCircle2 className="h-3 w-3" /> 0% Unmet Needs
                      </motion.span>
                    )}
                  </div>

                  {/* Profit & Unmet Needs Drop Highlight */}
                  <div className="mt-3 flex items-end justify-between border-b border-slate-100 pb-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Achievable Profit
                      </p>
                      <p className="font-display text-xl font-extrabold text-emerald-700">
                        {formatCurrency(sc.expected_profit_inr)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Unmet Needs
                      </p>
                      <p
                        className={`font-display text-lg font-extrabold ${sc.unmet_needs_pct <= 1
                            ? 'text-emerald-700'
                            : isBaseline
                              ? 'text-rose-600'
                              : 'text-amber-600'
                          }`}
                      >
                        {sc.unmet_needs_pct}%
                      </p>
                    </div>
                  </div>

                  {/* Explicit Unmet Needs Drop Pill */}
                  {!isBaseline && unmetDrop > 0 && (
                    <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800">
                      <TrendingDown className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>
                        Unmet Needs dropped {baselineScenario.unmet_needs_pct}% →{' '}
                        {sc.unmet_needs_pct}% (-{unmetDrop}%)
                      </span>
                    </div>
                  )}
                  {isBaseline && sc.unmet_needs_pct > 0 && (
                    <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>Equal split exceeds limits ({sc.unmet_needs_pct}% shortfall)</span>
                    </div>
                  )}

                  {/* Explicit Fallow Land Pill when tight water/budget leaves unplanted acres */}
                  {!isBaseline && (sc.fallow_land_acres || 0) >= 0.05 && (
                    <div className="mt-2 flex min-w-0 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span className="min-w-0 break-words">
                        {Number(sc.fallow_land_acres).toFixed(2)} ac Left Fallow (Water Saved)
                      </span>
                    </div>
                  )}

                  {/* Water & Budget Mini-Metrics */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-50 p-2 text-center">
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-semibold text-slate-400">Green Rain</p>
                      <p className="text-xs font-bold text-emerald-700">
                        {Math.round(sc.green_water_mm_acres)}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-semibold text-slate-400">Blue Irrig.</p>
                      <p className="text-xs font-bold text-sky-700">
                        {Math.round(sc.blue_water_mm_acres)}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-semibold text-slate-400">Budget</p>
                      <p className="text-xs font-bold text-amber-700">
                        ₹{Math.round(sc.budget_used_inr / 1000)}k
                      </p>
                    </div>
                  </div>
                </div>

                {/* Crop Acreage Chips + Season Split */}
                <div className="mt-3 min-w-0 border-t border-slate-100 pt-2.5">
                  <div className="mb-2 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      Tractor:{' '}
                      {sc.resource_breakdown?.tractor_hours_used ?? sc.tractor_hours_used ?? 0} hrs
                    </span>
                    <span
                      title={`Estimated Seed Cost: ₹${Math.round(
                        sc.resource_breakdown?.seed_cost_inr || 0
                      ).toLocaleString('en-IN')}`}
                      className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200/80"
                    >
                      NPK: {Math.round(sc.resource_breakdown?.fertilizer_kg_estimated || 0)} kg
                    </span>
                  </div>
                  <p className="mb-1.5 text-[11px] font-semibold text-slate-500">
                    {sc.season_mode === 'sequential' && sc.season_breakdown
                      ? `Kharif ${sc.season_breakdown.kharif.allocated_acres}/${params.total_land_acres} ac • Rabi ${sc.season_breakdown.rabi.allocated_acres}/${params.total_land_acres} ac`
                      : `Crop Allocation (${sc.allocated_land_acres} / ${params.total_land_acres} ac)`}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {topCrops.length > 0 ? (
                      topCrops.map((crop) => (
                        <span
                          key={crop.crop_id}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${CROP_BADGE_COLORS[crop.crop_id] ||
                            'border-slate-200 bg-slate-50 text-slate-700'
                            }`}
                        >
                          {crop.crop_name}: {crop.acres.toFixed(2)} ac
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">No feasible allocation</span>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </section>
      )}

      {/* 2. Interactive Recharts Row: Grouped Water Bar + Stacked Crop Allocation Bar */}
      {showAnalytics && (
      <section className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Grouped Bar Chart: Green Rainwater vs Blue Irrigation Water */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45 }}
          className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Water Used Across Scenarios (Green Rain vs. Blue Irrigation)
              </h3>
              <p className="text-xs text-slate-500">
                Grouped comparison in mm-acres across Baseline, Optimised &amp; Custom scenarios
              </p>
            </div>
            <Droplets className="h-4 w-4 shrink-0 text-sky-600" />
          </div>
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={waterChartData} margin={{ top: 8, right: 10, left: -10, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="name"
                  interval={0}
                  tick={{ fontSize: 10, fill: '#475569' }}
                />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  dataKey="greenWater"
                  name="Green Rainwater (mm-ac)"
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={true}
                  animationDuration={700}
                />
                <Bar
                  dataKey="blueWater"
                  name="Blue Irrigation Water (mm-ac)"
                  fill="#0284c7"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={true}
                  animationDuration={700}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Stacked Bar Chart: Recommended Crop Allocation (Acres) per Scenario */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.5 }}
          className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Recommended Crop Allocation by Scenario (Acres)
              </h3>
              <p className="text-xs text-slate-500">
                Stacked acreage split showing diversification from Baseline to Optimised plans
              </p>
            </div>
            <PieChartIcon className="h-4 w-4 shrink-0 text-emerald-600" />
          </div>
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={cropAllocationBarData} margin={{ top: 8, right: 10, left: -10, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="name"
                  interval={0}
                  tick={{ fontSize: 10, fill: '#475569' }}
                />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit=" ac" />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {Object.entries(CROP_COLORS).map(([cid, color]) => (
                  <Bar
                    key={cid}
                    dataKey={cid}
                    stackId="acres"
                    name={CROP_LABELS[cid]}
                    fill={color}
                    isAnimationActive={true}
                    animationDuration={700}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </section>
      )}

      {/* 3. Donut Breakdown (with Center Label) + "Why This Decision?" Explainer Card */}
      {showAnalytics && (
      <section className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive Donut Chart per Scenario */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.4 }}
          className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md lg:col-span-5"
        >
          <div className="mb-2 flex min-w-0 flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Crop Mix Donut Breakdown
              </h3>
              <p className="text-xs text-slate-500">
                Exact acre &amp; % share for selected scenario
              </p>
            </div>
            <select
              value={activeDonutScenario?.scenario_id || ''}
              onChange={(e) => setDonutScenarioId(e.target.value)}
              className="max-w-full min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 focus:border-emerald-600 focus:outline-none"
            >
              {allScenarios.map((sc) => (
                <option key={sc.scenario_id} value={sc.scenario_id}>
                  {getShortChartName(sc)}
                </option>
              ))}
            </select>
          </div>

          <div className="relative h-72 w-full min-w-0">
            {/* Crisp Center Label inside Donut Hole */}
            <div className="pointer-events-none absolute inset-x-0 top-[44%] flex -translate-y-1/2 flex-col items-center justify-center text-center">
              <span className="font-display text-lg font-extrabold text-slate-900 leading-none">
                {Number(activeDonutScenario?.allocated_land_acres || 0).toFixed(1)} ac
              </span>
              <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                Planted
              </span>
            </div>

            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                  isAnimationActive={true}
                  animationDuration={700}
                >
                  {donutData.map((entry) => (
                    <Cell
                      key={entry.cropId}
                      fill={
                        entry.cropId === 'fallow'
                          ? '#cbd5e1'
                          : CROP_COLORS[entry.cropId] || '#059669'
                      }
                    />
                  ))}
                </Pie>
                <Tooltip content={<DonutTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* "Why This Decision?" Explainer Card */}
        {explanation && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45 }}
            className="flex min-w-0 flex-col justify-between rounded-2xl border border-emerald-200/90 bg-white p-5 shadow-sm lg:col-span-7"
          >
            <div className="min-w-0 space-y-3.5">
              <div className="flex min-w-0 items-start gap-2.5 border-b border-slate-100 pb-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Lightbulb className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Why This Decision? — Plain-Language Trade-off Explainer
                  </h3>
                  <p className="break-words text-xs font-semibold text-emerald-700">
                    {explanation.headline}
                  </p>
                </div>
              </div>

              {/* 1-Line Comparison Pill Strip vs Baseline */}
              <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2">
                <span className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-800 ring-1 ring-sky-200">
                  <TrendingDown className="h-3 w-3 shrink-0 text-emerald-600" />
                  <span>
                    Water Saved vs Baseline:{' '}
                    {waterSavedVsBase >= 0 ? `${waterSavedVsBase} mm-ac` : '0 mm-ac'}
                  </span>
                </span>
                <span
                  className={`inline-flex max-w-full flex-wrap items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${
                    extraProfitVsBase >= 0
                      ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                      : 'bg-amber-50 text-amber-800 ring-amber-200'
                    }`}
                >
                  {extraProfitVsBase >= 0 ? (
                    <TrendingUp className="h-3 w-3 shrink-0 text-emerald-600" />
                  ) : (
                    <TrendingDown className="h-3 w-3 shrink-0 text-amber-600" />
                  )}
                  <span>
                    Profit vs Baseline:{' '}
                    {extraProfitVsBase >= 0
                      ? `+₹${extraProfitVsBase.toLocaleString('en-IN')}`
                      : `-₹${Math.abs(extraProfitVsBase).toLocaleString('en-IN')}`}
                  </span>
                </span>
                <span className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                  <TrendingDown className="h-3 w-3 shrink-0 text-emerald-600" />
                  <span>
                    Unmet Needs Reduction:{' '}
                    {unmetReductionVsBase > 0 ? `-${unmetReductionVsBase}%` : '0%'}
                  </span>
                </span>
              </div>

              {/* Crop Shift Pills (Show ALL changed crops including Jowar) */}
              {explanation.crop_shift_summary?.length > 0 && (
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Crop Shifts:
                  </span>
                  {explanation.crop_shift_summary.map((item) => (
                    <span
                      key={item.crop_id}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${item.delta_acres > 0
                          ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                          : 'bg-slate-100 text-slate-700'
                        }`}
                    >
                      {item.crop_name}{' '}
                      {item.delta_acres > 0 ? `+${item.delta_acres}` : item.delta_acres} ac
                    </span>
                  ))}
                </div>
              )}

              {/* Market Saturation Warning Callout when Crowding is High */}
              <AnimatePresence>
                {explanation.market_saturation_warning && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex min-w-0 items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
                  >
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <p className="min-w-0 flex-1 break-words leading-relaxed font-medium">
                      {explanation.market_saturation_warning}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Intentional Fallow Land Safeguard Callout */}
              <AnimatePresence>
                {explanation.fallow_land_note && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex min-w-0 items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-slate-800"
                  >
                    <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                    <p className="min-w-0 flex-1 break-words leading-relaxed font-medium">
                      {explanation.fallow_land_note}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Trade-off Bullets */}
              <ul className="min-w-0 space-y-2">
                {explanation.bullets
                  .filter(
                    (b) =>
                      b !== explanation.market_saturation_warning &&
                      b !== explanation.fallow_land_note
                  )
                  .map((bullet, idx) => (
                    <li
                      key={idx}
                      className="flex min-w-0 items-start gap-2 text-xs leading-relaxed text-slate-700"
                    >
                      <ArrowDownRight className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span className="min-w-0 flex-1 break-words">{bullet}</span>
                    </li>
                  ))}
              </ul>
            </div>

            {/* Hinglish Farmer Summary */}
            <div className="mt-4 min-w-0 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <MessageSquareHeart className="h-4 w-4 shrink-0" />
                Kisan Salah (Simple Hinglish)
              </div>
              <p className="mt-1.5 break-words text-xs leading-relaxed text-slate-700">
                {explanation.hinglish_summary}
              </p>
            </div>
          </motion.div>
        )}
      </section>
      )}
    </div>
  );
}
