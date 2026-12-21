import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  CheckCircle2,
  CloudRain,
  Cpu,
  Droplets,
  FlaskConical,
  HandHelping,
  MapPin,
  PlusCircle,
  RotateCcw,
  Thermometer,
  Waves,
} from 'lucide-react';

const INITIAL_WATER_LISTINGS = [
  {
    id: 'w1',
    farmer: 'Kisan Sharma',
    type: 'offer',
    volumeLiters: 5000,
    distanceKm: 1.2,
    source: 'Borewell Surplus',
    village: 'Rau, Indore',
    status: 'Available Today',
  },
  {
    id: 'w2',
    farmer: 'Ramesh Patel',
    type: 'offer',
    volumeLiters: 3500,
    distanceKm: 1.8,
    source: 'Farm Pond (Khet Talab)',
    village: 'Sanwer Road, Indore',
    status: 'Morning Slot',
  },
  {
    id: 'w3',
    farmer: 'Suresh Verma',
    type: 'request',
    volumeLiters: 4000,
    distanceKm: 0.9,
    source: 'Drip Tank Refill Needed',
    village: 'Depalpur, Indore',
    status: 'Urgent (24 hrs)',
  },
];

export default function WaterSoilPlanTab({
  weather,
  weatherScenario,
  sensorResult,
  onSimulateSensor,
  onClearSensor,
  isSimulatingSensor,
  onJumpToDashboard,
}) {
  const [previewRainAlert, setPreviewRainAlert] = useState(false);
  const [listings, setListings] = useState(INITIAL_WATER_LISTINGS);
  const [connectedIds, setConnectedIds] = useState([]);
  const [composerMode, setComposerMode] = useState(null); // 'offer' | 'request' | null
  const [draftVolume, setDraftVolume] = useState(3000);
  const [draftNote, setDraftNote] = useState('');

  // Sync ESP32 sensor readings with Simulate Dry Soil Sensor state
  const isDrySpike = Boolean(sensorResult);
  const soilMoisture = isDrySpike
    ? sensorResult.telemetry.soil_moisture_pct
    : weatherScenario === 'heavy'
    ? 62.5
    : weatherScenario === 'drought'
    ? 31.0
    : 46.0;
  const soilTemp = isDrySpike
    ? sensorResult.telemetry.soil_temp_c
    : weatherScenario === 'drought'
    ? 31.4
    : weather?.metrics?.temperature_c
    ? Number((weather.metrics.temperature_c + 1.2).toFixed(1))
    : 26.8;
  const soilPh = isDrySpike ? 7.5 : 7.3;

  // Check next-2-day rain probability from weather forecast
  const nextTwoDays = (weather?.daily_forecast || []).slice(0, 2);
  const next2dRainProb = nextTwoDays.length
    ? Math.max(...nextTwoDays.map((d) => Number(d.precip_prob_pct || 0)))
    : 0;
  const rainAlertActive =
    previewRainAlert || weatherScenario === 'heavy' || next2dRainProb > 40;
  const displayRainProb = previewRainAlert
    ? 72
    : weatherScenario === 'heavy'
    ? Math.max(next2dRainProb, 78)
    : next2dRainProb;

  const handleToggleConnect = (id) => {
    setConnectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmitListing = (e) => {
    e.preventDefault();
    if (!composerMode) return;
    const nextItem = {
      id: `user_${Date.now()}`,
      farmer: 'Aapka Khet (Your Farm)',
      type: composerMode,
      volumeLiters: Math.max(500, Number(draftVolume) || 3000),
      distanceKm: 0.0,
      source:
        draftNote.trim() ||
        (composerMode === 'offer' ? 'Shared Borewell / Pond' : 'Protective Irrigation Need'),
      village: 'Indore Plot A',
      status: 'Just Posted',
    };
    setListings((prev) => [nextItem, ...prev]);
    setDraftNote('');
    setComposerMode(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28 }}
      className="space-y-5"
    >
      {/* Top Section Banner: "Aaj ki Salah" Smart Irrigation Advisory */}
      <motion.div
        layout
        className={`rounded-2xl border p-4 shadow-sm ${
          isDrySpike
            ? 'border-amber-300 bg-gradient-to-r from-amber-50 via-white to-amber-50/40'
            : rainAlertActive
            ? 'border-sky-300 bg-gradient-to-r from-sky-50 via-white to-emerald-50/50'
            : 'border-emerald-200 bg-gradient-to-r from-emerald-50/80 via-white to-sky-50/40'
        }`}
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
                isDrySpike
                  ? 'bg-amber-600'
                  : rainAlertActive
                  ? 'bg-sky-600'
                  : 'bg-emerald-600'
              }`}
            >
              {isDrySpike ? (
                <Activity className="h-5 w-5 animate-pulse" />
              ) : rainAlertActive ? (
                <CloudRain className="h-5 w-5" />
              ) : (
                <Droplets className="h-5 w-5" />
              )}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-800 ring-1 ring-slate-200">
                  Aaj ki Salah &bull; Khet ka Digital Saathi
                </span>
                {rainAlertActive && !isDrySpike && (
                  <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
                    Rain Chance {displayRainProb}% (&gt;40% Threshold)
                  </span>
                )}
              </div>
              <h2 className="mt-1 font-display text-base font-bold text-slate-900">
                {isDrySpike
                  ? 'Mitti mein nami achanak giri hai (18.5%) — turant drip/protective sinchai aur drought-hardy plan apnayein.'
                  : rainAlertActive
                  ? 'Agle 2 din baarish ki sambhavna hai, sinchai filhal rokein.'
                  : 'Mausam saaf hai — borewell paani bachane ke liye subah/shaam drip sinchai chalayein.'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                {isDrySpike
                  ? 'ESP32 sensor alert synced: PuLP optimiser has shifted crop acres toward Chickpea & Jowar.'
                  : rainAlertActive
                  ? `Predicted rainfall probability (${displayRainProb}%) covers immediate root-zone ET0. Pausing pumping today saves ~1,800 L/acre.`
                  : `Current 2-day rain chance is ${next2dRainProb}%. Toggle preview below to test rain-pause irrigation guidance.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewRainAlert((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                previewRainAlert
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-sky-200 bg-white text-sky-700 hover:bg-sky-50'
              }`}
            >
              <CloudRain className="h-3.5 w-3.5" />
              {previewRainAlert ? 'Exit Rain Preview' : 'Test Rain Alert (>40%)'}
            </button>
            {isDrySpike && (
              <button
                type="button"
                onClick={onJumpToDashboard}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                View Replanned Mix
              </button>
            )}
          </div>
        </div>
      </motion.div>

      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Card: Live/Simulated ESP32 Soil Sensor Card */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5"
        >
          <div>
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                    isDrySpike
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-sky-50 text-sky-700'
                  }`}
                >
                  <Cpu className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    ESP32 Smart Soil Sensor
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Node: INDORE-SOIL-NODE-04 &bull; Black Cotton Soil
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                  isDrySpike
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isDrySpike ? 'animate-ping bg-amber-600' : 'bg-emerald-600'
                  }`}
                />
                {isDrySpike ? 'Dry Spike Alert' : 'Healthy Moisture'}
              </span>
            </div>

            {/* 3 Telemetry Gauges: Moisture %, Temp °C, Soil pH */}
            <div className="mt-4 space-y-4">
              {/* Soil Moisture */}
              <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Droplets className="h-4 w-4 text-sky-600" />
                    Soil Moisture (Root Zone)
                  </span>
                  <span
                    className={`font-display text-xl font-extrabold ${
                      soilMoisture < 25 ? 'text-amber-600' : 'text-sky-700'
                    }`}
                  >
                    {soilMoisture}%
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                  <div
                    style={{ width: `${Math.min(100, soilMoisture)}%` }}
                    className={`h-full rounded-full transition-all duration-500 ${
                      soilMoisture < 25 ? 'bg-amber-500' : 'bg-sky-600'
                    }`}
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                  <span>Critical (&lt;25%)</span>
                  <span>Optimal (40–60%)</span>
                </div>
              </div>

              {/* Soil Temp & pH Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                    <Thermometer className="h-4 w-4 text-amber-600" />
                    Soil Temp
                  </div>
                  <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                    {soilTemp}°C
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {soilTemp > 33 ? 'High evaporation stress' : 'Normal root zone warmth'}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                    <FlaskConical className="h-4 w-4 text-emerald-600" />
                    Soil pH
                  </div>
                  <p className="mt-1 font-display text-2xl font-extrabold text-emerald-700">
                    {soilPh}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Balanced Malwa vertisol
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Sync Actions (Synced with App-level Dry Soil Simulation) */}
          <div className="mt-5 flex flex-wrap gap-2.5 border-t border-slate-100 pt-4">
            <motion.button
              type="button"
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.985 }}
              disabled={isSimulatingSensor}
              onClick={onSimulateSensor}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60"
            >
              <Activity className={`h-4 w-4 ${isSimulatingSensor ? 'animate-pulse' : ''}`} />
              {isSimulatingSensor ? 'Simulating Spike...' : 'Simulate Dry Soil Sensor'}
            </motion.button>
            {isDrySpike && (
              <button
                type="button"
                onClick={onClearSensor}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </motion.section>

        {/* Right Card: Water Share Network */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05 }}
          className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7"
        >
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <Waves className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Water Share Network (Community Irrigation Pool)
                </h3>
                <p className="text-xs text-slate-500">
                  Share surplus borewell/farm-pond water with nearby Indore farmers
                </p>
              </div>
            </div>
          </div>

          {/* Two Action Buttons: Offer Water / Request Water */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.99 }}
              onClick={() =>
                setComposerMode((prev) => (prev === 'offer' ? null : 'offer'))
              }
              className={`flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all ${
                composerMode === 'offer'
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              <PlusCircle className="h-4 w-4 shrink-0" />
              Mere paas atirikt paani hai (Offer Water)
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.99 }}
              onClick={() =>
                setComposerMode((prev) => (prev === 'request' ? null : 'request'))
              }
              className={`flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all ${
                composerMode === 'request'
                  ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                  : 'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100'
              }`}
            >
              <HandHelping className="h-4 w-4 shrink-0" />
              Kya aapko paani chahiye? (Request Water)
            </motion.button>
          </div>

          {/* Quick Inline Composer */}
          {composerMode && (
            <form
              onSubmit={handleSubmitListing}
              className="mt-3 flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-end"
            >
              <div className="w-full sm:w-36">
                <label className="text-[11px] font-semibold text-slate-600">
                  Volume (Liters)
                </label>
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={draftVolume}
                  onChange={(e) => setDraftVolume(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>
              <div className="min-w-0 flex-1">
                <label className="text-[11px] font-semibold text-slate-600">
                  Source / Timing Note
                </label>
                <input
                  type="text"
                  placeholder={
                    composerMode === 'offer'
                      ? 'e.g., Solar pump surplus 6 AM - 10 AM'
                      : 'e.g., Need water for Chana critical irrigation'
                  }
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  className="mt-1 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Post to Network
              </button>
            </form>
          )}

          {/* Nearby Farmer Cards */}
          <div className="mt-4 space-y-2.5">
            {listings.map((item) => {
              const isOffer = item.type === 'offer';
              const isConnected = connectedIds.includes(item.id);
              return (
                <motion.div
                  key={item.id}
                  whileHover={{ y: -1 }}
                  className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          isOffer
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isOffer ? 'Water Offered' : 'Water Requested'}
                      </span>
                      <span className="break-words text-xs font-bold text-slate-900">
                        {item.farmer} — {item.volumeLiters.toLocaleString('en-IN')} L{' '}
                        {isOffer ? 'extra' : 'needed'}, {item.distanceKm} km door
                      </span>
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-2 break-words text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-sky-600" />
                        {item.village}
                      </span>
                      <span>&bull;</span>
                      <span>{item.source}</span>
                      <span>&bull;</span>
                      <span className="font-semibold text-slate-600">{item.status}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleConnect(item.id)}
                    className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                      isConnected
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700'
                    }`}
                  >
                    {isConnected ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Request Sent
                      </>
                    ) : isOffer ? (
                      'Book Slot'
                    ) : (
                      'Help Farmer'
                    )}
                  </button>
                </motion.div>
              );
            })}
          </div>
        </motion.section>
      </div>
    </motion.div>
  );
}

