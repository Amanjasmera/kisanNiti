import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';
import {
  fetchCrops,
  fetchWeather,
  runOptimization,
  simulateDrySoilTelemetry,
} from './api/client';
import HeroHeader from './components/HeroHeader';
import ControlPanel, { DEMO_PRESETS } from './components/ControlPanel';
import KpiCards from './components/KpiCards';
import DashboardCharts from './components/DashboardCharts';
import WaterSoilPlanTab from './components/WaterSoilPlanTab';
import KisanChaupalTab from './components/KisanChaupalTab';
import SeedFertilizerTab from './components/SeedFertilizerTab';

const DEFAULT_PARAMS = DEMO_PRESETS[0].params;
const DEFAULT_LOCATION = {
  name: 'Indore, MP',
  fullName: 'Indore, Madhya Pradesh, India',
  lat: 22.7196,
  lon: 75.8577,
};

function withLocation(payload, loc) {
  return {
    ...payload,
    lat: loc?.lat ?? DEFAULT_LOCATION.lat,
    lon: loc?.lon ?? DEFAULT_LOCATION.lon,
    location_name: loc?.name || DEFAULT_LOCATION.name,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [crops, setCrops] = useState([]);
  const [location, setLocation] = useState(DEFAULT_LOCATION);
  const [weather, setWeather] = useState(null);
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [activePresetId, setActivePresetId] = useState('normal_season');
  const [optimization, setOptimization] = useState(null);
  const [customScenarios, setCustomScenarios] = useState([]);
  const [sensorResult, setSensorResult] = useState(null);
  const [focusedScenarioKey, setFocusedScenarioKey] = useState('normal');
  const [isMockFallback, setIsMockFallback] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [addingCustom, setAddingCustom] = useState(false);
  const [isSimulatingSensor, setIsSimulatingSensor] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const executeOptimization = useCallback(
    async (nextParams, clearSensor = true, nextLocation = location) => {
      setIsOptimizing(true);
      setErrorMsg('');
      try {
        const data = await runOptimization(withLocation(nextParams, nextLocation));
        setOptimization(data);
        setIsMockFallback(Boolean(data._mockFallback));
        if (data.weather) {
          setWeather(data.weather);
        }
        if (clearSensor) {
          setSensorResult(null);
        }
      } catch (err) {
        setErrorMsg(
          err?.message || 'Could not compute farm optimization plan.'
        );
      } finally {
        setIsOptimizing(false);
      }
    },
    [location]
  );

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      setLoadingInitial(true);
      try {
        const [cropsRes, weatherRes, optRes] = await Promise.all([
          fetchCrops(),
          fetchWeather('normal', false, DEFAULT_LOCATION),
          runOptimization(withLocation(DEFAULT_PARAMS, DEFAULT_LOCATION)),
        ]);
        if (!active) return;
        setCrops(cropsRes.crops || []);
        setWeather(optRes.weather || weatherRes);
        setOptimization(optRes);
        setIsMockFallback(Boolean(optRes._mockFallback || cropsRes._mockFallback));
      } catch (err) {
        if (!active) return;
        setErrorMsg(err?.message || 'Failed to load AgriBalance data.');
      } finally {
        if (active) setLoadingInitial(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const handleParamChange = (key, value) => {
    setActivePresetId('');
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleCrop = (cropId) => {
    setActivePresetId('');
    setParams((prev) => {
      const exists = prev.selected_crops.includes(cropId);
      if (exists && prev.selected_crops.length <= 1) {
        return prev;
      }
      const next = exists
        ? prev.selected_crops.filter((id) => id !== cropId)
        : [...prev.selected_crops, cropId];
      return { ...prev, selected_crops: next };
    });
  };

  const handleApplyPreset = async (preset) => {
    const nextParams = { ...preset.params };
    setActivePresetId(preset.id);
    setParams(nextParams);
    setFocusedScenarioKey(
      nextParams.weather_scenario === 'drought' ? 'drought_tight' : 'normal'
    );
    await executeOptimization(nextParams, true, location);
  };

  const handleScenarioChange = async (scenarioKey) => {
    setActivePresetId('');
    const nextParams = { ...params, weather_scenario: scenarioKey };
    setParams(nextParams);
    setFocusedScenarioKey(scenarioKey === 'drought' ? 'drought_tight' : 'normal');
    setLoadingWeather(true);
    try {
      const weatherData = await fetchWeather(scenarioKey, false, location);
      setWeather(weatherData);
      await executeOptimization(nextParams, true, location);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to switch weather scenario.');
    } finally {
      setLoadingWeather(false);
    }
  };

  const handleLocationChange = async (nextLocation) => {
    setLocation(nextLocation);
    setLoadingWeather(true);
    setErrorMsg('');
    try {
      const weatherData = await fetchWeather(
        params.weather_scenario,
        false,
        nextLocation
      );
      setWeather(weatherData);
      await executeOptimization(params, true, nextLocation);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to update climate for selected location.');
    } finally {
      setLoadingWeather(false);
    }
  };

  const handleAddCustomScenario = async (draft) => {
    if (customScenarios.length >= 2) return;
    setAddingCustom(true);
    setErrorMsg('');
    try {
      const customPayload = withLocation(
        {
          ...params,
          available_water_mm_acres: Math.round(
            (params.available_water_mm_acres * (draft.water_pct || 100)) / 100
          ),
          total_budget_inr: Math.round(
            (params.total_budget_inr * (draft.budget_pct || 100)) / 100
          ),
          priority: draft.priority,
          no_till: draft.no_till,
          drip_irrigation: draft.drip_irrigation,
          cuma_pooling: draft.cuma_pooling,
          index_insurance: draft.index_insurance,
          weather_scenario: draft.weather_scenario,
        },
        location
      );
      const res = await runOptimization(customPayload);
      const picked =
        draft.weather_scenario === 'drought'
          ? res.scenarios.drought_tight
          : res.scenarios.normal;
      const customCard = {
        ...picked,
        isCustom: true,
        scenario_id: `custom_${Date.now()}`,
        scenario_name: draft.name || 'Custom Scenario',
        scenario_badge: `${draft.weather_scenario.toUpperCase()} • ${draft.water_pct}% Water • ${draft.budget_pct}% ₹`,
      };
      setCustomScenarios((prev) => [...prev, customCard]);
      setIsMockFallback(Boolean(res._mockFallback));
    } catch (err) {
      setErrorMsg(err?.message || 'Could not solve custom scenario.');
    } finally {
      setAddingCustom(false);
    }
  };

  const handleRemoveCustomScenario = (scenarioId) => {
    setCustomScenarios((prev) => prev.filter((sc) => sc.scenario_id !== scenarioId));
  };

  const handleSimulateSensor = async () => {
    setIsSimulatingSensor(true);
    setErrorMsg('');
    try {
      const res = await simulateDrySoilTelemetry(withLocation(params, location));
      setSensorResult(res);
      setIsMockFallback(Boolean(res._mockFallback));
      if (res.optimization) {
        setOptimization(res.optimization);
        if (res.optimization.weather) {
          setWeather(res.optimization.weather);
        }
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Dry-soil sensor simulation failed.');
    } finally {
      setIsSimulatingSensor(false);
    }
  };

  const handleClearSensor = () => {
    setSensorResult(null);
    executeOptimization(params, true, location);
  };

  const handleEnableCumaFromChaupal = async () => {
    const nextParams = { ...params, cuma_pooling: true };
    setActivePresetId('');
    setParams(nextParams);
    await executeOptimization(nextParams, true, location);
    setActiveTab('dashboard');
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 text-slate-900">
      <HeroHeader
        weather={weather}
        weatherScenario={params.weather_scenario}
        onScenarioChange={handleScenarioChange}
        location={location}
        onLocationChange={handleLocationChange}
        loadingWeather={loadingWeather}
        isMockFallback={isMockFallback}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        sensorActive={Boolean(sensorResult)}
      />

      <main className="mx-auto w-full max-w-[1440px] min-w-0 px-4 py-5 sm:px-6">
        {errorMsg && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              <span className="break-words">{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => executeOptimization(params, true)}
              className="shrink-0 rounded-lg bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-700"
            >
              Retry
            </button>
          </div>
        )}

        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
              className="min-w-0 space-y-6"
            >
              <div className="grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-12">
                {/* Left Sidebar: Sticky Resource & Practice Control Panel */}
                <div className="min-w-0 lg:col-span-4 xl:col-span-3 lg:sticky lg:top-36 xl:top-24 lg:self-start lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1 sidebar-scroll">
                  <ControlPanel
                    crops={crops}
                    params={params}
                    activePresetId={activePresetId}
                    onApplyPreset={handleApplyPreset}
                    onChange={handleParamChange}
                    onToggleCrop={handleToggleCrop}
                    onRunOptimize={() => executeOptimization(params, true)}
                    onSimulateSensor={handleSimulateSensor}
                    isOptimizing={isOptimizing}
                    isSimulatingSensor={isSimulatingSensor}
                  />
                </div>

                {/* Right Top Section: KPI Row + Scenario Comparison Cards */}
                <div className="min-w-0 space-y-6 lg:col-span-8 xl:col-span-9">
                  {loadingInitial && !optimization ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      {[1, 2, 3, 4].map((n) => (
                        <div
                          key={n}
                          className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
                        />
                      ))}
                    </div>
                  ) : (
                    <>
                      <KpiCards
                        optimization={optimization}
                        focusedScenarioKey={focusedScenarioKey}
                        onFocusScenario={setFocusedScenarioKey}
                      />
                      <DashboardCharts
                        section="scenarios"
                        optimization={optimization}
                        params={params}
                        focusedScenarioKey={focusedScenarioKey}
                        customScenarios={customScenarios}
                        onAddCustomScenario={handleAddCustomScenario}
                        onRemoveCustomScenario={handleRemoveCustomScenario}
                        addingCustom={addingCustom}
                        sensorResult={sensorResult}
                        onClearSensor={handleClearSensor}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Lower Full-Width Section: Charts, Donut Breakdown & "Why This Decision?" Explainer */}
              {(!loadingInitial || optimization) && (
                <DashboardCharts
                  section="analytics"
                  optimization={optimization}
                  params={params}
                  focusedScenarioKey={focusedScenarioKey}
                  customScenarios={customScenarios}
                  onAddCustomScenario={handleAddCustomScenario}
                  onRemoveCustomScenario={handleRemoveCustomScenario}
                  addingCustom={addingCustom}
                  sensorResult={sensorResult}
                  onClearSensor={handleClearSensor}
                />
              )}
            </motion.div>
          )}

          {activeTab === 'water_soil' && (
            <WaterSoilPlanTab
              key="water_soil"
              weather={weather}
              weatherScenario={params.weather_scenario}
              sensorResult={sensorResult}
              onSimulateSensor={handleSimulateSensor}
              onClearSensor={handleClearSensor}
              isSimulatingSensor={isSimulatingSensor}
              onJumpToDashboard={() => setActiveTab('dashboard')}
            />
          )}

          {activeTab === 'chaupal' && (
            <KisanChaupalTab
              key="chaupal"
              cumaPooling={params.cuma_pooling}
              onEnableCumaAndOptimize={handleEnableCumaFromChaupal}
            />
          )}

          {activeTab === 'seed_guide' && (
            <SeedFertilizerTab key="seed_guide" crops={crops} />
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
