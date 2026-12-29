// Open-Meteo y zippopotam simulados: la CI no depende de APIs ajenas (desde las IPs
// compartidas de GitHub fallan a menudo). Los usan el servidor (preload.js) y el navegador (fixtures.js).
let cities = [];
for (const file of ['/fake-cities.json', '../../src/data/cities.json']) {
  try { cities = require(file); break; } catch { /* en el contenedor de Playwright no está */ }
}

const PLACES = {
  3128760: ['Barcelona', 41.39, 2.16, 'ES', 'Cataluña', 'España'],
  3121456: ['Girona', 41.98, 2.82, 'ES', 'Cataluña', 'España'],
  3118514: ['Lleida', 41.62, 0.63, 'ES', 'Cataluña', 'España'],
  3117735: ['Madrid', 40.42, -3.7, 'ES', 'Comunidad de Madrid', 'España'],
  2988507: ['Paris', 48.85, 2.35, 'FR', 'Île-de-France', 'Francia'],
  4717560: ['Paris', 33.66, -95.56, 'US', 'Texas', 'Estados Unidos'],
  5128581: ['New York', 40.71, -74.01, 'US', 'New York', 'Estados Unidos'],
};
const POSTCODES = { '28013': 3117735, '10001': 5128581 };

function place(id, lang) {
  const known = PLACES[id];
  const city = cities.find((c) => c.id === id);
  if (!known && !city) return null;
  const [name, latitude, longitude, country_code, admin1, country] = known ?? [city.en, 40, 0, 'XX', '', ''];
  return { id, name: city?.[lang] ?? name, latitude, longitude, country_code, admin1, country, elevation: 12, timezone: 'Europe/Madrid' };
}

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/** Datos inventados pero verosímiles, con las mismas series que se piden. */
function forecast(q) {
  const today = new Date(`${iso(new Date())}T00:00:00Z`);
  const hours = Array.from({ length: 48 }, (_, i) => new Date(+today + i * 3600_000));
  const days = Array.from({ length: 7 }, (_, i) => iso(new Date(+today + i * 86400_000)));
  const value = (name, i) => {
    if (name.startsWith('temperature_2m_min')) return 8 + (i % 3);
    if (name.startsWith('temperature')) return Math.round((14 + 5 * Math.sin((i - 9) / 3.8)) * 10) / 10;
    if (name === 'apparent_temperature') return 13;
    if (name === 'weather_code') return [0, 2, 3, 61, 71, 95, 45][Math.floor(i / 3) % 7];
    if (name.startsWith('precipitation_probability')) return (i * 7) % 100;
    if (name.startsWith('precipitation')) return i % 9 === 3 ? 1.4 : 0;
    if (name.startsWith('wind_direction')) return (i * 25) % 360;
    if (name === 'is_day') return i % 24 >= 7 && i % 24 < 19 ? 1 : 0;
    if (name === 'pressure_msl') return 1018;
    if (name === 'relative_humidity_2m') return 70;
    return 6 + (i % 5);
  };
  const series = (section, times) => Object.fromEntries((q.get(section) ?? '').split(',').filter(Boolean).map((name) => [name,
    name === 'sunrise' ? days.map((d) => `${d}T08:10`) : name === 'sunset' ? days.map((d) => `${d}T17:30`) : times.map((_, i) => value(name, i))]));
  const hourTimes = hours.map((h) => h.toISOString().slice(0, 16));
  const current = series('current', [0]);
  return {
    timezone: 'Europe/Madrid', elevation: 12,
    current: { time: hourTimes[12], ...Object.fromEntries(Object.entries(current).map(([k, v]) => [k, v[0]])) },
    hourly: { time: hourTimes, ...series('hourly', hourTimes) },
    daily: { time: days, ...series('daily', days) },
  };
}

/** Devuelve { status, body } o null si la URL no es de una API simulada. */
exports.handle = (href) => {
  const url = new URL(href);
  const q = url.searchParams;
  const lang = q.get('language') ?? 'en';
  if (url.hostname === 'api.zippopotam.us') return { status: 404, body: {} };
  if (url.hostname === 'api.open-meteo.com') return { status: 200, body: forecast(q) };
  if (url.hostname !== 'geocoding-api.open-meteo.com') return null;
  if (url.pathname === '/v1/get') {
    const p = place(Number(q.get('id')), lang);
    return p ? { status: 200, body: p } : { status: 404, body: { error: true } };
  }
  const name = (q.get('name') ?? '').toLowerCase();
  const cc = q.get('countryCode');
  const found = POSTCODES[name] ? [place(POSTCODES[name], lang)]
    : Object.keys(PLACES).map((id) => place(Number(id), lang)).filter((p) => p.name.toLowerCase().startsWith(name));
  const results = found.filter((p) => !cc || p.country_code === cc);
  return { status: 200, body: results.length ? { results } : {} };
};
