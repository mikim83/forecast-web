import { KIND, type Lang } from './i18n';
import { aemetFor, applyAemet } from './aemet';
import { modelFor, merge, VERIFIED } from './models';
import { charge } from './quota';

export interface Place {
  id?: number; name: string; admin1?: string; country?: string; country_code?: string;
  latitude: number; longitude: number; elevation?: number; timezone?: string;
  /** Id de GeoNames del municipio. */
  admin3_id?: number;
}
export interface Forecast {
  timezone: string; elevation: number;
  /** Momento en que se pidieron los datos a Open-Meteo (ISO, UTC). */
  fetched_at: string;
  /** Modelo verificado para el país, si lo hay; si no, selección automática. */
  model?: string;
  /** Presente cuando las temperaturas y el cielo son de AEMET. */
  official?: 'AEMET';
  current: Record<string, number> & { time: string };
  hourly: Record<string, number[]> & { time: string[] };
  daily: Record<string, number[]> & { time: string[]; sunrise: any; sunset: any };
}

// Caché en memoria + presupuesto diario: el plan gratuito de Open-Meteo admite 10.000 llamadas/día.
const cache = new Map<string, { at: number; data: any }>();
const DAILY_BUDGET = 8000;
let day = '';
let used = 0;
const misses = new Map<string, { at: number; status: number }>();

const pending = new Map<string, Promise<any>>();

/** Peticiones simultáneas a la misma URL comparten una sola llamada. */
function cached<T>(url: string, ttl: number): Promise<T> {
  let p = pending.get(url);
  if (!p) pending.set(url, (p = load<T>(url, ttl).finally(() => pending.delete(url))));
  return p;
}

async function load<T>(url: string, ttl: number): Promise<T> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttl) return hit.data;
  const miss = misses.get(url);
  if (miss && Date.now() - miss.at < 3600_000) throw new Error(`upstream ${miss.status}`);
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; used = 0; }
  try {
    if (used >= DAILY_BUDGET) throw new Error('budget');
    charge();
    used++;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (res.status === 400 || res.status === 404) {
      if (misses.size > 3000) misses.delete(misses.keys().next().value!);
      misses.set(url, { at: Date.now(), status: res.status });
    }
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    const data = { ...(await res.json()), fetched_at: new Date().toISOString() };
    if (cache.size > 3000) cache.delete(cache.keys().next().value!);
    cache.set(url, { at: Date.now(), data });
    return data;
  } catch (err) {
    if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.data;
    throw err;
  }
}

export async function placeById(id: number, lang: Lang): Promise<Place | null> {
  try {
    const p = await cached<any>(`https://geocoding-api.open-meteo.com/v1/get?id=${id}&language=${lang}`, 7 * 86400_000);
    return p?.latitude != null ? p : null;
  } catch (e) {
    if (e instanceof Error && /upstream 40[04]/.test(e.message)) return null;
    throw e;
  }
}

export async function searchPlaces(name: string, lang: Lang, country?: string): Promise<Place[]> {
  const q = new URLSearchParams({ name, count: '10', language: lang, ...(country ? { countryCode: country } : {}) });
  const r = await cached<any>(`https://geocoding-api.open-meteo.com/v1/search?${q}`, 86400_000);
  return r.results ?? [];
}

export async function postcodePlace(zip: string, cc: string, lang: Lang): Promise<Place | null> {
  const found = (await searchPlaces(zip, lang, cc))[0];
  if (found) return found;
  // Open-Meteo no cubre los códigos de algunos países (GB, PT…): segunda fuente
  try {
    const code = cc === 'GB' ? zip.split(' ')[0] : zip;
    const r = await cached<any>(`https://api.zippopotam.us/${cc.toLowerCase()}/${encodeURIComponent(code)}`, 7 * 86400_000);
    const p = r.places?.[0];
    return p ? { name: p['place name'], admin1: p.state, country: r.country, country_code: cc, latitude: Number(p.latitude), longitude: Number(p.longitude) } : null;
  } catch {
    return null;
  }
}

export async function forecast(lat: number, lon: number, country?: string, area?: number): Promise<Forecast> {
  const [base, aemet] = await Promise.all([models(lat, lon, country), aemetFor(country, area)]);
  return aemet ? { ...applyAemet(base, aemet), official: 'AEMET' } : base;
}

async function models(lat: number, lon: number, country?: string): Promise<Forecast> {
  const q = new URLSearchParams({
    latitude: lat.toFixed(2), longitude: lon.toFixed(2), timezone: 'auto', forecast_days: '7', forecast_hours: '48',
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,is_day',
    hourly: 'temperature_2m,relative_humidity_2m,precipitation,precipitation_probability,weather_code,wind_speed_10m,wind_direction_10m,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant,sunrise,sunset,uv_index_max',
  });
  const base = cached<Forecast>(`https://api.open-meteo.com/v1/forecast?${q}`, 15 * 60_000);
  const model = modelFor(country);
  if (!model) return base;
  const own = new URLSearchParams(q);
  for (const [section, list] of Object.entries(VERIFIED)) own.set(section, list);
  own.set('models', model);
  // Si el modelo del país falla, se queda la selección automática
  const [auto, mine] = await Promise.all([base, cached<any>(`https://api.open-meteo.com/v1/forecast?${own}`, 15 * 60_000).catch(() => null)]);
  return mine ? { ...merge(auto, mine), model } : auto;
}

export const slugify = (s: string) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'x';
export const placePath = (p: { id?: number; name: string }, lang: Lang) => `/${lang}/${KIND[lang]}/${slugify(p.name)}-${p.id}`;
export const idFromSlug = (s: string) => Number(/(?:^|-)(\d{1,10})$/.exec(s)?.[1] ?? 0);
export const region = (p: Place) => [p.admin1 !== p.name ? p.admin1 : '', p.country].filter(Boolean).join(', ');

/** Ubicación aproximada por IP, cabeceras "visitor location" de Cloudflare. */
export async function visitorPlace(h: Headers, lang: Lang): Promise<Place | null> {
  const lat = Number(h.get('cf-iplatitude') || NaN);
  const lon = Number(h.get('cf-iplongitude') || NaN);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const city = Buffer.from(h.get('cf-ipcity') ?? '', 'latin1').toString('utf8').slice(0, 80);
  const cc = h.get('cf-ipcountry') ?? undefined;
  if (city) {
    try {
      const match = (await searchPlaces(city, lang)).find(
        (p) => p.country_code === cc && Math.abs(p.latitude - lat) < 0.5 && Math.abs(p.longitude - lon) < 0.7);
      if (match) return match;
    } catch { /* sin geocodificación: se usan las coordenadas */ }
  }
  return { name: city, country_code: cc, latitude: lat, longitude: lon };
}
