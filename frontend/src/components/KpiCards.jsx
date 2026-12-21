import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  IndianRupee,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import AnimatedNumber from './AnimatedNumber';

const kpiGridVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const kpiCardVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: 'easeOut' },
  },
};

export default function KpiCards({
  optimization,
  focusedScenarioKey,
  onFocusScenario,
}) {
  const scenarios = optimization?.scenarios;
  const activeScenario =
    scenarios?.[focusedScenarioKey] || scenarios?.normal || null;
  const baseline = scenarios?.baseline || null;

  if (!activeScenario) {
    return null;
  }

  const profitDelta = baseline
    ? activeScenario.expected_profit_inr - baseline.expected_profit_inr
    : 0;
  const blueWaterLakh = (activeScenario.blue_water_liters || 0) / 100000;
  const greenWaterLakh = (activeScenario.green_water_liters || 0) / 100000;
  const totalWaterLakh = (activeScenario.total_water_liters || 0) / 100000;

  const budgetPct =
    activeScenario.available_budget_inr > 0
      ? Math.min(
          100,
          Math.round(
            (activeScenario.budget_used_inr / activeScenario.available_budget_inr) * 100
          )
        )
      : 0;

  const isUnmetHealthy = activeScenario.unmet_needs_pct <= 1.0;

  const tabs = [
    { key: 'normal', label: scenarios?.normal?.name || 'Normal Weather + Standard Budget' },
    { key: 'drought_tight', label: scenarios?.drought_tight?.name || 'Drought + Tight Budget' },
    { key: 'baseline', label: scenarios?.baseline?.name || 'Fixed Baseline (Equal Split)' },
  ];

  const isSequential = activeScenario.season_mode === 'sequential';
  const grossCap = activeScenario.gross_capacity_acres || optimization.inputs.total_land_acres;

  return (
    <div className="min-w-0 space-y-3">
      {/* Scenario Spotlight Pills */}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-slate-500">
            Inspect KPIs for:
          </span>
          {tabs.map((tab) => {
            const active = focusedScenarioKey === tab.key;
            return (
              <motion.button
                key={tab.key}
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onFocusScenario(tab.key)}
                className={`max-w-full rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? tab.key === 'drought_tight'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : tab.key === 'baseline'
                      ? 'bg-slate-800 text-white shadow-sm'
                      : 'bg-emerald-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </motion.button>
            );
          })}
        </div>
        <span className="min-w-0 break-words text-xs font-medium text-slate-500">
          {isSequential && activeScenario.season_breakdown ? (
            <>
              Kharif: <strong className="text-slate-800">{activeScenario.season_breakdown.kharif.allocated_acres}</strong> ac &bull; Rabi:{' '}
              <strong className="text-slate-800">{activeScenario.season_breakdown.rabi.allocated_acres}</strong> ac (of {grossCap} crop-ac)
            </>
          ) : (
            <>
              Planted: <strong className="text-slate-800">{activeScenario.allocated_land_acres}</strong> /{' '}
              {optimization.inputs.total_land_acres} acres
            </>
          )}
        </span>
      </div>

      {/* 4 KPI Summary Cards with Staggered Entrance */}
      <motion.div
        variants={kpiGridVariants}
        initial="hidden"
        animate="visible"
        className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* Card 1: Total Water Used (Blue vs Green split) */}
        <motion.div
          variants={kpiCardVariants}
          whileHover={{ y: -3 }}
          className="min-w-0 rounded-2xl border border-sky-200/80 bg-white p-4 shadow-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Water Used
              </p>
              <p className="mt-1 whitespace-nowrap font-display text-[21px] font-extrabold text-slate-900">
                <AnimatedNumber value={activeScenario.total_water_mm_acres} decimals={0} suffix=" mm-ac" />
              </p>
              <p className="text-[11px] font-medium text-sky-700">
                {totalWaterLakh.toFixed(1)} Lakh Liters total
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Droplets className="h-5 w-5" />
            </span>
          </div>

          {/* Animated Green vs Blue Split Bar */}
          <div className="mt-3">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${activeScenario.green_water_share_pct}%` }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
                className="bg-emerald-500"
                title="Green Water (Rainfall)"
              />
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${activeScenario.blue_water_share_pct}%` }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
                className="bg-sky-600"
                title="Blue Water (Irrigation)"
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold">
              <span className="text-emerald-700">
                Green {activeScenario.green_water_share_pct}% ({greenWaterLakh.toFixed(1)}L)
              </span>
              <span className="text-sky-700">
                Blue {activeScenario.blue_water_share_pct}% ({blueWaterLakh.toFixed(1)}L)
              </span>
            </div>
          </div>
        </motion.div>

        {/* Card 2: Budget Used (₹) */}
        <motion.div
          variants={kpiCardVariants}
          whileHover={{ y: -3 }}
          className="min-w-0 rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Budget Used (₹)
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                <AnimatedNumber value={activeScenario.budget_used_inr} prefix="₹" />
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                of ₹{activeScenario.available_budget_inr.toLocaleString('en-IN')} limit ({budgetPct}%)
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Wallet className="h-5 w-5" />
            </span>
          </div>

          <div className="mt-3">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${budgetPct}%` }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
                className="h-full rounded-full bg-amber-500"
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-500">
                Tractor: {activeScenario.tractor_hours_used} hrs
              </span>
              {activeScenario.machinery_saved_inr > 0 ? (
                <span className="font-bold text-emerald-700">
                  CUMA Saved ₹{activeScenario.machinery_saved_inr.toLocaleString('en-IN')}
                </span>
              ) : (
                <span className="font-medium text-amber-700">Input + Machine Cost</span>
              )}
            </div>
          </div>
        </motion.div>

        {/* Card 3: Expected Profit (₹) */}
        <motion.div
          variants={kpiCardVariants}
          whileHover={{ y: -3 }}
          className="min-w-0 rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Expected Profit (₹)
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-emerald-700">
                <AnimatedNumber value={activeScenario.expected_profit_inr} prefix="₹" />
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                Gross Revenue ₹{activeScenario.gross_revenue_inr.toLocaleString('en-IN')}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <IndianRupee className="h-5 w-5" />
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {focusedScenarioKey !== 'baseline' && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  profitDelta >= 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                <TrendingUp className="h-3 w-3" />
                {profitDelta >= 0 ? '+' : ''}₹{Math.round(profitDelta).toLocaleString('en-IN')} vs Baseline
              </span>
            )}
            {activeScenario.insurance_payout_inr > 0 && (
              <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                Insurance Shield +₹{activeScenario.insurance_payout_inr.toLocaleString('en-IN')}
              </span>
            )}
          </div>
        </motion.div>

        {/* Card 4: Unmet Needs (%) */}
        <motion.div
          variants={kpiCardVariants}
          whileHover={{ y: -3 }}
          className={`min-w-0 rounded-2xl border bg-white p-4 shadow-sm ${
            isUnmetHealthy ? 'border-emerald-200/80' : 'border-amber-300 bg-amber-50/20'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Unmet Needs (%)
              </p>
              <p
                className={`mt-1 font-display text-2xl font-extrabold ${
                  isUnmetHealthy ? 'text-emerald-700' : 'text-amber-600'
                }`}
              >
                <AnimatedNumber value={activeScenario.unmet_needs_pct} decimals={1} suffix="%" />
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                {focusedScenarioKey === 'baseline'
                  ? 'Resource overspend / deficit'
                  : `${activeScenario.fallow_land_acres} ac unplanted due to limits`}
              </p>
            </div>
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                isUnmetHealthy
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-amber-100 text-amber-600'
              }`}
            >
              {isUnmetHealthy ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <AlertTriangle className="h-5 w-5" />
              )}
            </span>
          </div>

          <div className="mt-3 text-[11px]">
            {isUnmetHealthy ? (
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                Feasible Plan — All Needs Met
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-800">
                Tight: {activeScenario.binding_limits?.join(', ') || 'Water / Budget deficit'}
              </span>
            )}
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
