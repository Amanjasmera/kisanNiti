import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  ChevronDown,
  CloudRain,
  CloudSun,
  Droplets,
  LayoutDashboard,
  Loader2,
  MapPin,
  Navigation,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Sun,
  Thermometer,
  Users,
  X,
} from 'lucide-react';
import { reverseGeocodeNominatim, searchLocations } from '../api/client';

const QUICK_LOCATIONS = [
  { name: 'Indore, MP', fullName: 'Indore, Madhya Pradesh, India', lat: 22.7196, lon: 75.8577 },
  { name: 'Bhopal, MP', fullName: 'Bhopal, Madhya Pradesh, India', lat: 23.2599, lon: 77.4126 },
  { name: 'Dewas, MP', fullName: 'Dewas, Madhya Pradesh, India', lat: 22.9676, lon: 76.0534 },
  { name: 'Ujjain, MP', fullName: 'Ujjain, Madhya Pradesh, India', lat: 23.1765, lon: 75.7885 },
  { name: 'Pune, MH', fullName: 'Pune, Maharashtra, India', lat: 18.5204, lon: 73.8567 },
];

const SCENARIO_OPTIONS = [
  { key: 'normal', label: 'Normal Rainfall', icon: CloudSun },
  { key: 'drought', label: 'Drought (-30% Rain)', icon: Sun },
  { key: 'heavy', label: 'Heavy (+40% Rain)', icon: CloudRain },
];

const NAV_TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'water_soil', label: 'Water & Soil Plan', icon: Droplets },
  { id: 'chaupal', label: 'Kisan Chaupal', icon: Users },
  { id: 'seed_guide', label: 'Seed & Fertilizer Guide', icon: BookOpen },
];

export default function HeroHeader({
  weather,
  weatherScenario,
  onScenarioChange,
  location,
  onLocationChange,
  loadingWeather,
  isMockFallback,
  activeTab,
  onTabChange,
  sensorActive,
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [geoError, setGeoError] = useState('');
  const pickerRef = useRef(null);

  useEffect(() => {
    if (!pickerOpen) return undefined;
    const handleOutside = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setPickerOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [pickerOpen]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!pickerOpen || q.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return undefined;
    }
    let active = true;
    setSearching(true);
    const timer = setTimeout(async () => {
      const res = await searchLocations(q, 5);
      if (!active) return;
      setSearchResults(res.results || []);
      setSearching(false);
    }, 280);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery, pickerOpen]);

  const handleUseMyGps = () => {
    setGeoError('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Browser geolocation unavailable. Search your city below or keep Indore, MP.');
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = Number(pos.coords.latitude.toFixed(4));
          const lon = Number(pos.coords.longitude.toFixed(4));
          const resolvedName = await reverseGeocodeNominatim(lat, lon);
          await onLocationChange({
            name: resolvedName,
            fullName: resolvedName,
            lat,
            lon,
            isGps: true,
          });
          setPickerOpen(false);
          setSearchQuery('');
        } catch {
          setGeoError('Could not update weather for GPS coordinates.');
        } finally {
          setDetectingGps(false);
        }
      },
      (err) => {
        setDetectingGps(false);
        setGeoError(
          err?.code === 1
            ? 'GPS permission denied — type any district/city below or continue with Indore, MP.'
            : 'Location signal timed out — search your district/city below.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 }
    );
  };

  const handleSelectPlace = async (place) => {
    const shortDisplay = place.admin1
      ? `${place.name}, ${place.admin1}`
      : place.label || place.name;
    setGeoError('');
    await onLocationChange({
      name: shortDisplay,
      fullName: place.label || shortDisplay,
      lat: Number(place.latitude ?? place.lat),
      lon: Number(place.longitude ?? place.lon),
      isGps: false,
    });
    setPickerOpen(false);
    setSearchQuery('');
  };

  const displayLocation =
    location?.name ||
    weather?.location?.split('(')[0]?.trim() ||
    'Indore, MP';

  const confidence = weather?.uncertainty?.confidence || 'Medium';
  const confidenceReason =
    weather?.uncertainty?.summary ||
    `Confidence derived from 7-day ${displayLocation} rainfall and ET0 forecast spread.`;
  const metrics = weather?.metrics;
  const sourceLabel = isMockFallback
    ? 'Mock Preview'
    : weather?.source === 'open_meteo_live'
    ? 'Live Open-Meteo'
    : 'FastAPI Offline Weather';

  const confidenceStyles = {
    High: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Medium: 'bg-amber-50 text-amber-700 border-amber-200',
    Low: 'bg-rose-50 text-rose-700 border-rose-200',
  };

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md"
    >
      {/* Top Hero Row */}
      <div className="mx-auto flex max-w-[1440px] flex-col gap-1.5 px-4 py-1.5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
        {/* Brand Title */}
        <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
          <motion.div
            whileHover={{ rotate: -6, scale: 1.06 }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/25"
          >
            <Sprout className="h-5 w-5" />
          </motion.div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1 className="font-display text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
                AgriBalance — Smart Kheti &amp; Resource Optimiser
              </h1>
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                Khet ka Digital Saathi
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
              {/* Interactive Location Picker Pill */}
              <div ref={pickerRef} className="relative">
                <button
                  type="button"
                  onClick={() => setPickerOpen((prev) => !prev)}
                  aria-expanded={pickerOpen}
                  aria-label="Change farm location"
                  className="inline-flex max-w-[230px] items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 font-semibold text-emerald-800 transition-colors hover:border-emerald-400 hover:bg-emerald-100/70"
                >
                  {loadingWeather ? (
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin text-emerald-600" />
                  ) : (
                    <MapPin className="h-3 w-3 shrink-0 text-emerald-600" />
                  )}
                  <span className="truncate">{displayLocation}</span>
                  <ChevronDown
                    className={`h-3 w-3 shrink-0 text-emerald-600 transition-transform ${
                      pickerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {pickerOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      className="absolute left-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-xl"
                    >
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-display text-xs font-bold text-slate-900">
                            Select Farm Location
                          </p>
                          <p className="text-[10px] text-slate-500">
                            Fetches live Open-Meteo rainfall, temp &amp; FAO-56 ET0
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPickerOpen(false)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Use My GPS Button */}
                      <button
                        type="button"
                        onClick={handleUseMyGps}
                        disabled={detectingGps}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {detectingGps ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Detecting GPS Location...
                          </>
                        ) : (
                          <>
                            <Navigation className="h-3.5 w-3.5" />
                            Use My GPS (Auto-Detect)
                          </>
                        )}
                      </button>

                      {geoError && (
                        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] leading-snug text-amber-800">
                          {geoError}
                        </p>
                      )}

                      {/* Quick City / Village Search Input */}
                      <div className="mt-2.5">
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search city/district (Dewas, Bhopal, Pune)..."
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                          />
                          {searchQuery && (
                            <button
                              type="button"
                              onClick={() => setSearchQuery('')}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Search Results or Quick Presets */}
                      <div className="mt-2.5 max-h-48 overflow-y-auto">
                        {searching ? (
                          <div className="flex items-center gap-2 py-2 text-[11px] text-slate-500">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                            Searching places...
                          </div>
                        ) : searchQuery.trim().length >= 2 ? (
                          searchResults.length > 0 ? (
                            <ul className="space-y-1">
                              {searchResults.map((place, idx) => (
                                <li key={`${place.name}-${place.latitude}-${idx}`}>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectPlace(place)}
                                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-transparent px-2.5 py-1.5 text-left transition-colors hover:border-emerald-200 hover:bg-emerald-50/70"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-bold text-slate-900">
                                        {place.name}
                                      </p>
                                      <p className="truncate text-[10px] text-slate-500">
                                        {[place.admin1, place.country].filter(Boolean).join(', ')}
                                      </p>
                                    </div>
                                    <span className="shrink-0 text-[10px] font-mono text-slate-400">
                                      {Number(place.latitude).toFixed(2)}, {Number(place.longitude).toFixed(2)}
                                    </span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="py-2 text-[11px] text-slate-500">
                              No matching places found for "{searchQuery}".
                            </p>
                          )
                        ) : (
                          <div>
                            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Quick Select Farming Hubs
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {QUICK_LOCATIONS.map((hub) => {
                                const isCurrent =
                                  Math.abs((location?.lat ?? 22.7196) - hub.lat) < 0.03 &&
                                  Math.abs((location?.lon ?? 75.8577) - hub.lon) < 0.03;
                                return (
                                  <button
                                    key={hub.name}
                                    type="button"
                                    onClick={() =>
                                      handleSelectPlace({
                                        name: hub.name,
                                        label: hub.fullName,
                                        latitude: hub.lat,
                                        longitude: hub.lon,
                                      })
                                    }
                                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                      isCurrent
                                        ? 'bg-emerald-600 text-white'
                                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50'
                                    }`}
                                  >
                                    {hub.name}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {weather?.coordinates && (
                        <p className="mt-2.5 border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                          Active: {weather.coordinates.lat}°N, {weather.coordinates.lon}°E
                        </p>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              {metrics && (
                <>
                  <span className="inline-flex items-center gap-1">
                    <Thermometer className="h-3 w-3 text-amber-600" />
                    {metrics.temperature_c}°C
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Droplets className="h-3 w-3 text-sky-600" />
                    RH {metrics.humidity_pct}% &bull; 7d Rain {metrics.rainfall_7d_mm} mm &bull; ET0{' '}
                    {metrics.et0_daily_mm} mm/d
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Live Weather Scenario Badge + Uncertainty Confidence Pill */}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {SCENARIO_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = weatherScenario === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onScenarioChange(opt.key)}
                  disabled={loadingWeather}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
                    active
                      ? opt.key === 'drought'
                        ? 'bg-amber-600 text-white shadow-sm'
                        : opt.key === 'heavy'
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span className="whitespace-nowrap">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700">
            <span className="h-2 w-2 animate-pulse rounded-full bg-sky-600" />
            {sourceLabel}
          </span>

          <div className="group relative">
            <span
              className={`inline-flex cursor-help items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                confidenceStyles[confidence] || confidenceStyles.Medium
              }`}
            >
              {confidence === 'High' ? (
                <ShieldCheck className="h-3 w-3" />
              ) : (
                <ShieldAlert className="h-3 w-3" />
              )}
              Confidence: {confidence}
            </span>
            <div className="pointer-events-none absolute right-0 top-full z-40 mt-2 hidden w-72 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600 shadow-lg group-hover:block">
              <p className="font-semibold text-slate-900">
                Weather Uncertainty &amp; Spread
              </p>
              <p className="mt-1 leading-relaxed">{confidenceReason}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Clean Top Navigation Bar */}
      <nav
        aria-label="Primary sections"
        className="border-t border-slate-100 bg-slate-50/70"
      >
        <div className="mx-auto flex max-w-[1440px] items-center gap-1.5 overflow-x-auto px-4 py-1.5 sm:px-6">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                  isActive
                    ? 'text-emerald-800'
                    : 'text-slate-600 hover:bg-white/80 hover:text-slate-900'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeNavTab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-white shadow-sm ring-1 ring-emerald-200"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      isActive ? 'text-emerald-600' : 'text-slate-500'
                    }`}
                  />
                  <span>{tab.label}</span>
                  {tab.id === 'water_soil' && sensorActive && (
                    <span
                      title="Dry Soil Spike Active"
                      className="h-2 w-2 rounded-full bg-amber-500 animate-pulse"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </motion.header>
  );
}
