import {
  FALLBACK_CITIES,
  MOCK_CROPS,
  mockOptimize,
  mockSensorTelemetry,
  mockWeather,
} from './mockFallback';

const EXPLICIT_API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const DIRECT_BACKEND_URL = 'http://localhost:8000';

async function fetchWithTimeout(url, options = {}, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      signal: controller.signal,
      ...options,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function requestApi(path, options = {}) {
  const candidates = EXPLICIT_API_BASE
    ? [`${EXPLICIT_API_BASE}${path}`]
    : [`${path}`, `${DIRECT_BACKEND_URL}${path}`];

  let lastError = null;
  for (const url of candidates) {
    try {
      const data = await fetchWithTimeout(url, options);
      return { ...data, _mockFallback: false };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('Backend unreachable');
}

export async function fetchCrops() {
  try {
    return await requestApi('/api/crops');
  } catch {
    return {
      region: 'Indore, Madhya Pradesh',
      count: MOCK_CROPS.length,
      crops: MOCK_CROPS,
      _mockFallback: true,
    };
  }
}

export async function fetchWeather(scenario = 'normal', refresh = false, location = null) {
  const params = new URLSearchParams({ scenario, refresh: String(refresh) });
  if (location?.lat != null && location?.lon != null) {
    params.set('lat', String(location.lat));
    params.set('lon', String(location.lon));
    if (location.name) {
      params.set('location_name', location.name);
    }
  }
  try {
    return await requestApi(`/api/weather?${params.toString()}`);
  } catch {
    return { ...mockWeather(scenario, location), _mockFallback: true };
  }
}

export async function searchLocations(query, count = 5) {
  const cleanQ = String(query || '').trim();
  if (!cleanQ) {
    return { query: '', source: 'empty', results: [], _mockFallback: false };
  }
  const params = new URLSearchParams({ q: cleanQ, count: String(count) });
  try {
    return await requestApi(`/api/geocode?${params.toString()}`);
  } catch {
    const qLower = cleanQ.toLowerCase();
    const matched = FALLBACK_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(qLower) ||
        (c.admin1 && c.admin1.toLowerCase().includes(qLower))
    ).slice(0, count);
    return {
      query: cleanQ,
      source: 'offline_fallback',
      results: matched,
      _mockFallback: true,
    };
  }
}

export async function reverseGeocodeNominatim(lat, lon) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lon)}&zoom=10&accept-language=en`;
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Nominatim HTTP ${response.status}`);
    }
    const data = await response.json();
    const addr = data?.address || {};
    const place =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.suburb ||
      addr.county ||
      addr.state_district;
    const state = addr.state;
    if (place && state) return `${place}, ${state}`;
    if (place) return place;
    if (data?.name) return data.name;
    return 'Detected Location';
  } catch {
    return 'Detected Location';
  } finally {
    clearTimeout(timer);
  }
}

export async function runOptimization(payload) {
  try {
    return await requestApi('/api/optimize', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch {
    return mockOptimize(payload);
  }
}

export async function simulateDrySoilTelemetry(payload) {
  const locShort = payload?.location_name
    ? String(payload.location_name).split(',')[0].trim()
    : 'Indore';
  try {
    return await requestApi('/api/sensor-telemetry', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        sensor_id: `${locShort.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'INDORE'}-SOIL-NODE-04`,
        soil_moisture_pct: 18.5,
        baseline_moisture_pct: 46.0,
        soil_temp_c: 34.8,
      }),
    });
  } catch {
    return mockSensorTelemetry(payload);
  }
}
