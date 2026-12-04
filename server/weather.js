// Weather via Open-Meteo (free, no API key). Cached in memory for 30 minutes.
const cache = new Map();
async function cached(key, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < 30 * 60 * 1000) return hit.v;
  const v = await fn();
  cache.set(key, { t: Date.now(), v });
  return v;
}

export async function geocode(q) {
  return cached(`geo:${q.toLowerCase()}`, async () => {
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&format=json&name=${encodeURIComponent(q)}`);
    if (!r.ok) throw new Error('Geocoding failed');
    const j = await r.json();
    return (j.results || []).map(p => ({ name: [p.name, p.admin1, p.country].filter(Boolean).join(', '), lat: p.latitude, lon: p.longitude }));
  });
}

const CODES = {
  0: ['Clear', '☀️'], 1: ['Mostly clear', '🌤️'], 2: ['Partly cloudy', '⛅'], 3: ['Overcast', '☁️'], 45: ['Fog', '🌫️'], 48: ['Fog', '🌫️'],
  51: ['Drizzle', '🌦️'], 53: ['Drizzle', '🌦️'], 55: ['Drizzle', '🌦️'], 61: ['Rain', '🌧️'], 63: ['Rain', '🌧️'], 65: ['Heavy rain', '🌧️'],
  66: ['Freezing rain', '🌧️'], 67: ['Freezing rain', '🌧️'], 71: ['Snow', '🌨️'], 73: ['Snow', '🌨️'], 75: ['Heavy snow', '❄️'], 77: ['Snow', '🌨️'],
  80: ['Showers', '🌦️'], 81: ['Showers', '🌧️'], 82: ['Storms', '⛈️'], 85: ['Snow showers', '🌨️'], 86: ['Snow showers', '🌨️'], 95: ['Thunderstorm', '⛈️'], 96: ['Thunderstorm', '⛈️'], 99: ['Thunderstorm', '⛈️'],
};

/** Daily forecast for up to 16 days ahead. Returns { 'YYYY-MM-DD': {tmax,tmin,precip,label,icon} } */
export async function forecast(lat, lon) {
  if (process.env.WEATHER_MOCK) return mockForecast(lat);
  const key = `fc:${lat.toFixed(2)},${lon.toFixed(2)}`;
  return cached(key, async () => {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=16`);
    if (!r.ok) throw new Error('Forecast failed');
    const j = await r.json();
    const d = j.daily; const out = {};
    d.time.forEach((date, i) => {
      const [label, icon] = CODES[d.weather_code[i]] || ['—', '🌡️'];
      out[date] = { tmax: d.temperature_2m_max[i], tmin: d.temperature_2m_min[i], precip: d.precipitation_probability_max[i], label, icon };
    });
    return out;
  });
}
export const avgTemp = w => (w ? (w.tmax + w.tmin) / 2 : null);

// Offline demo data (set WEATHER_MOCK=1): plausible temperatures by latitude, no network.
function mockForecast(lat) {
  const out = {}; const base = 28 - Math.abs(lat) * 0.35; const codes = [0, 1, 2, 3, 61, 80, 2, 1];
  for (let i = 0; i < 16; i++) {
    const d = new Date(Date.now() + i * 864e5).toISOString().slice(0, 10);
    const code = codes[(i * 5 + Math.round(lat)) % codes.length]; const [label, icon] = CODES[code];
    const t = base + Math.sin(i / 2) * 3;
    out[d] = { tmax: +(t + 4).toFixed(1), tmin: +(t - 3).toFixed(1), precip: code >= 61 ? 70 : 10, label, icon };
  }
  return out;
}
