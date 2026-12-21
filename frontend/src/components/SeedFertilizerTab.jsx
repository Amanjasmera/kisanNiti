import { motion } from 'framer-motion';
import { Droplets, FlaskConical, Leaf, Sprout } from 'lucide-react';

const AGRONOMY_GUIDE = {
  wheat: {
    varieties: 'HI-1544 (Purna), Lokwan, MP-3288',
    seedRate: '40–45 kg / acre',
    fertilizer: 'NPK 48:24:16 kg/ac (50% N basal, 50% at CRI irrigation)',
    waterTip: 'Critical stages: CRI (21 days) & flowering. Drip saves ~25% borewell water.',
  },
  rice: {
    varieties: 'Pusa Sugandha-5, Kranti, JR-201',
    seedRate: '10–12 kg / acre (nursery)',
    fertilizer: 'NPK 45:24:18 kg/ac + Zinc Sulphate 10 kg/ac',
    waterTip: 'Use Alternate Wetting & Drying (AWD) to avoid excessive blue water draw.',
  },
  soybean: {
    varieties: 'JS 95-60, JS 20-34, RVS 2001-4',
    seedRate: '30–32 kg / acre',
    fertilizer: 'NPK 10:26:12 kg/ac + Sulphur 8 kg/ac (Rhizobium seed treatment)',
    waterTip: 'Thrives on Indore Kharif rainwater; avoid waterlogging via ridge-furrow sowing.',
  },
  maize: {
    varieties: 'JM-216, HQPM-1, Pratap Makka-5',
    seedRate: '7–8 kg / acre',
    fertilizer: 'NPK 48:24:16 kg/ac (split Urea at knee-high & tasseling)',
    waterTip: 'Tasseling and grain-filling stages are moisture-sensitive; mulch helps retain moisture.',
  },
  jowar: {
    varieties: 'CSV-20, CSV-23, JJ-1041',
    seedRate: '4–5 kg / acre',
    fertilizer: 'NPK 32:16:12 kg/ac (low input requirement)',
    waterTip: 'Ultra drought-hardy millet; needs ~85% rainwater and minimal supplemental irrigation.',
  },
  chickpea: {
    varieties: 'JG-11, JG-14, Dollar Kabuli (JGK-1)',
    seedRate: '32–35 kg / acre',
    fertilizer: 'NPK 8:20:8 kg/ac + Rhizobium/PSB culture',
    waterTip: 'Ideal with No-Till residual moisture; 1–2 light irrigations (branching & podding) suffice.',
  },
};

export default function SeedFertilizerTab({ crops }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28 }}
      className="min-w-0 space-y-4"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Sprout className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="break-words font-display text-base font-bold text-slate-900">
              Seed &amp; Fertilizer Guide — Indore / Malwa Agronomy
            </h2>
            <p className="break-words text-xs text-slate-500">
              Crop-wise seed rate, balanced NPK schedule, and soil-moisture pairing guidance
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
          {crops.length} Regional Crops
        </span>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
        {crops.map((crop, idx) => {
          const guide = AGRONOMY_GUIDE[crop.id] || {};
          return (
            <motion.div
              key={crop.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.3, delay: idx * 0.04 }}
              className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="min-w-0">
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      {crop.season} Season
                    </span>
                    <h3 className="break-words font-display text-base font-extrabold text-slate-900">
                      {crop.name} ({crop.local_name})
                    </h3>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-700">
                      <Droplets className="h-3 w-3 shrink-0" />
                      {crop.water_req_mm} mm
                    </span>
                    {crop.is_drought_resistant && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <Leaf className="h-2.5 w-2.5 shrink-0" /> Drought Hardy
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-3 min-w-0 space-y-2.5 text-xs">
                  <div className="min-w-0 rounded-xl bg-slate-50 p-2.5">
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Recommended Malwa Varieties
                    </p>
                    <p className="mt-0.5 break-words font-semibold text-slate-800">
                      {guide.varieties}
                    </p>
                  </div>

                  <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="min-w-0 rounded-xl border border-emerald-100 bg-emerald-50/40 p-2.5">
                      <p className="text-[10px] font-bold uppercase text-emerald-700">
                        Seed Rate
                      </p>
                      <p className="mt-0.5 break-words font-bold text-slate-900">
                        {guide.seedRate}
                      </p>
                    </div>
                    <div className="min-w-0 rounded-xl border border-sky-100 bg-sky-50/40 p-2.5">
                      <p className="text-[10px] font-bold uppercase text-sky-700">
                        Rainwater Share
                      </p>
                      <p className="mt-0.5 break-words font-bold text-slate-900">
                        {Math.round(crop.green_water_share * 100)}% Green
                      </p>
                    </div>
                  </div>

                  <div className="min-w-0 rounded-xl border border-amber-100 bg-amber-50/40 p-2.5">
                    <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-amber-800">
                      <FlaskConical className="h-3 w-3 shrink-0" />
                      Fertilizer Schedule (Per Acre)
                    </p>
                    <p className="mt-0.5 break-words text-slate-700">{guide.fertilizer}</p>
                  </div>
                </div>
              </div>

              <p className="mt-3 break-words border-t border-slate-100 pt-2.5 text-[11px] leading-relaxed text-slate-600">
                <strong className="text-sky-700">Water &amp; Soil Tip: </strong>
                {guide.waterTip}
              </p>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}

