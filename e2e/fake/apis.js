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
  3109402: ['Cerdanyola del Vallès', 41.49, 2.14, 'ES', 'Cataluña', 'España', 6356285],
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
  const [name, latitude, longitude, country_code, admin1, country, admin3_id] = known ?? [city.en, 40, 0, 'XX', '', ''];
  return { id, name: city?.[lang] ?? name, latitude, longitude, country_code, admin1, country, admin3_id, elevation: 12, timezone: 'Europe/Madrid' };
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
    if (name === 'apparent_temperature') return -0.4; // para comprobar que no sale "-0"
    if (name === 'weather_code') return [0, 2, 3, 61, 71, 95, 45][Math.floor(i / 3) % 7];
    if (name.startsWith('precipitation_probability')) return (i * 7) % 100;
    if (name.startsWith('precipitation')) return i % 9 === 3 ? 1.4 : 0;
    if (name.startsWith('wind_direction')) return (i * 25) % 360;
    if (name === 'is_day') return i % 24 >= 7 && i % 24 < 19 ? 1 : 0;
    if (name === 'pressure_msl') return 1018;
    if (name === 'relative_humidity_2m') return 70 + (i % 20);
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

// ---------- Avisos ----------

/** Hora local de Madrid (la de la previsión simulada) a instante ISO; `day` 0 es hoy. */
function madrid(day, hour) {
  const today = iso(new Date());
  const probe = new Date(`${today}T12:00:00Z`);
  const offset = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(probe)) - 12;
  return new Date(Date.parse(`${today}T00:00:00Z`) + (day * 24 + hour - offset) * 3600_000).toISOString();
}

const around = (lat, lon) => [[lat - 0.5, lon - 0.5], [lat - 0.5, lon + 0.5], [lat + 0.5, lon + 0.5], [lat + 0.5, lon - 0.5], [lat - 0.5, lon - 0.5]];

function cap({ level, code, start, end, lat, lon, description }) {
  const info = (language, event) => `<info><language>${language}</language><event>${event}</event><onset>${start}</onset><expires>${end}</expires>
    <description>${description}</description><instruction>Esté atento.</instruction>
    <eventCode><valueName>AEMET-Meteoalerta fenomeno</valueName><value>${code};x</value></eventCode>
    <parameter><valueName>AEMET-Meteoalerta nivel</valueName><value>${level}</value></parameter>
    <area><areaDesc>Zona</areaDesc><polygon>${around(lat, lon).map((p) => p.join(',')).join(' ')}</polygon></area></info>`;
  return `<?xml version="1.0"?><alert><status>Actual</status><msgType>Alert</msgType>${info('es-ES', 'Aviso')}${info('en-GB', 'Warning')}</alert>`;
}

function tar(files) {
  const blocks = files.flatMap((text, i) => {
    const data = Buffer.from(text);
    const head = Buffer.alloc(512);
    head.write(`aviso${i}.xml`);
    head.write(data.length.toString(8).padStart(11, '0'), 124);
    return [head, data, Buffer.alloc((512 - (data.length % 512)) % 512)];
  });
  return Buffer.concat([...blocks, Buffer.alloc(1024)]);
}

// Barcelona: viento naranja desde hoy y lluvia amarilla mañana. Girona y Madrid: ninguno vigente
const spanish = () => [
  cap({ level: 'amarillo', code: 'PR', start: madrid(1, 13), end: madrid(1, 20), lat: 41.39, lon: 2.16, description: 'Acumulada en 1 hora: 20 mm.' }),
  cap({ level: 'naranja', code: 'VI', start: madrid(0, 0), end: madrid(1, 16), lat: 41.39, lon: 2.16, description: 'Rachas máximas: 90 km/h. <script>window.x=1</script>'.replace(/</g, '&lt;') }),
  cap({ level: 'verde', code: 'NE', start: madrid(0, 0), end: madrid(1, 20), lat: 41.39, lon: 2.16, description: 'Sin aviso.' }),
  cap({ level: 'rojo', code: 'TO', start: madrid(-3, 0), end: madrid(-2, 0), lat: 40.42, lon: -3.7, description: 'Caducado.' }),
];

const CAPS = 'https://www.aemet.es/documentos_d/eltiempo/prediccion/avisos/cap/';
const rss = () => `<rss><channel>${spanish().map((_, i) => `<item><link>${CAPS}aviso${i}.xml</link></item>`).join('')}</channel></rss>`;

/** Predicción de municipio de AEMET: 7 días con 21/3 grados y las horas de los dos primeros. */
function aemetXml(hourly) {
  const days = Array.from({ length: hourly ? 2 : 7 }, (_, i) => iso(new Date(Date.now() + i * 86400_000)));
  const body = (day) => (hourly
    ? Array.from({ length: 24 }, (_, h) => pad(h)).map((h) => `<estado_cielo periodo="${h}" descripcion="Despejado">11</estado_cielo><temperatura periodo="${h}">${5 + Math.round(Number(h) / 2)}</temperatura><humedad_relativa periodo="${h}">55</humedad_relativa>`).join('') + '<prob_precipitacion periodo="0107">15</prob_precipitacion>'
    : '<prob_precipitacion periodo="00-24">5</prob_precipitacion><estado_cielo periodo="00-24" descripcion="Poco nuboso">12</estado_cielo><temperatura><maxima>21</maxima><minima>3</minima></temperatura>');
  return `<?xml version="1.0"?><root><prediccion>${days.map((d) => `<dia fecha="${d}">${body(d)}</dia>`).join('')}</prediccion></root>`;
}

/** Devuelve { status, body } (o { status, raw }), o null si la URL no es de una API simulada. */
exports.handle = (href) => {
  const url = new URL(href);
  const q = url.searchParams;
  const lang = q.get('language') ?? 'en';
  if (url.hostname === 'opendata.aemet.es') {
    return url.pathname.includes('/avisos_cap/') ? { status: 200, body: { estado: 200, datos: 'https://opendata.aemet.es/opendata/sh/avisos' } } : { status: 200, raw: tar(spanish()) };
  }
  if (url.pathname.endsWith('_RSS.xml')) return { status: 200, raw: rss() };
  if (href.startsWith(CAPS)) return { status: 200, raw: spanish()[Number(/aviso(\d+)\.xml$/.exec(href)[1])] };
  if (url.hostname === 'www.aemet.es') return { status: 200, raw: aemetXml(url.pathname.includes('municipios_h')) };
  if (url.hostname === 'api.weather.gov') {
    const here = q.get('point')?.startsWith('40.71');
    return { status: 200, body: { features: here ? [{ properties: { status: 'Actual', messageType: 'Alert', severity: 'Severe', event: 'Winter Storm Warning', description: 'Heavy snow.', instruction: '', onset: madrid(0, 0), ends: madrid(1, 12) } }] : [] } };
  }
  if (url.hostname === 'api.weather.gc.ca') return { status: 200, body: { features: [] } };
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
