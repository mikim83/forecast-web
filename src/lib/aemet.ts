/**
 * Predicción de AEMET por municipio para las ciudades de España: máximas, mínimas, cielo y probabilidad
 * de lluvia de 7 días, y temperatura y humedad hora a hora mientras las da (unos dos días).
 * La cantidad de lluvia, el viento y el resto siguen siendo de Open-Meteo. Si AEMET falla, no se cambia nada.
 */
import codes from '../data/ine.json';

interface Hour { temp?: number; hum?: number; code?: number; pop?: number }
interface Day { tmax?: number; tmin?: number; code?: number; pop?: number }
export interface Aemet { hours: Map<string, Hour>; days: Map<string, Day> }

/** Estado del cielo de AEMET (por su descripción) al código WMO que usa la web. */
export function wmo(description: string): number | undefined {
  const t = description.toLowerCase();
  if (t.includes('tormenta')) return 95;
  if (t.includes('nieve')) return t.includes('escasa') ? 71 : 73;
  if (t.includes('lluvia')) return t.includes('escasa') ? 61 : 63;
  if (t.includes('niebla') || t.includes('bruma')) return 45;
  if (t.includes('poco nuboso')) return 1;
  if (t.includes('muy nuboso') || t.includes('cubierto')) return 3;
  if (t.includes('nuboso') || t.includes('intervalos') || t.includes('nubes')) return 2;
  if (t.includes('despejado') || t.includes('calima')) return 0;
}

const number = (s?: string) => (s?.trim() && Number.isFinite(Number(s)) ? Number(s) : undefined);
const attr = (attrs: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(attrs)?.[1];
const elements = (xml: string, tag: string) =>
  [...xml.matchAll(new RegExp(`<${tag}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</${tag}>)`, 'g'))].map((m) => ({ attrs: m[1] ?? '', body: m[2] ?? '' }));

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);

export function parseHourly(xml: string): Map<string, Hour> {
  const hours = new Map<string, Hour>();
  const slot = (date: string, hour: number) => {
    const key = `${addDays(date, Math.floor(hour / 24))}T${String(hour % 24).padStart(2, '0')}:00`;
    let h = hours.get(key);
    if (!h) hours.set(key, (h = {}));
    return h;
  };
  for (const day of elements(xml, 'dia')) {
    const date = attr(day.attrs, 'fecha');
    if (!date) continue;
    for (const [tag, field] of [['temperatura', 'temp'], ['humedad_relativa', 'hum'], ['estado_cielo', 'code']] as const) {
      for (const el of elements(day.body, tag)) {
        const period = attr(el.attrs, 'periodo');
        if (period?.length !== 2) continue;
        const value = field === 'code' ? wmo(attr(el.attrs, 'descripcion') ?? '') : number(el.body);
        if (value != null) slot(date, Number(period))[field] = value;
      }
    }
    // La probabilidad de lluvia viene por tramos ("0713", "1901"): se reparte entre sus horas
    for (const el of elements(day.body, 'prob_precipitacion')) {
      const period = attr(el.attrs, 'periodo'), value = number(el.body);
      if (period?.length !== 4 || value == null) continue;
      const from = Number(period.slice(0, 2)), length = (Number(period.slice(2)) - from + 24) % 24 || 24;
      for (let i = 0; i < length; i++) slot(date, from + i).pop = value;
    }
  }
  return hours;
}

export function parseDaily(xml: string): Map<string, Day> {
  const days = new Map<string, Day>();
  for (const day of elements(xml, 'dia')) {
    const date = attr(day.attrs, 'fecha');
    if (!date) continue;
    const temps = elements(day.body, 'temperatura')[0]?.body ?? '';
    const pops = elements(day.body, 'prob_precipitacion')
      .map((el) => ({ period: attr(el.attrs, 'periodo'), value: number(el.body) }))
      .filter((p) => p.value != null);
    const skies = elements(day.body, 'estado_cielo')
      .map((el) => ({ period: attr(el.attrs, 'periodo'), code: wmo(attr(el.attrs, 'descripcion') ?? '') }))
      .filter((s) => s.code != null);
    // Primero el día entero (o sin tramo, en los días lejanos); si ya ha pasado, lo que quede
    const order = [undefined, '00-24', '12-24', '06-12', '12-18', '18-24'];
    const code = order.map((p) => skies.find((s) => s.period === p)).find(Boolean)?.code;
    const whole = pops.find((p) => p.period === undefined || p.period === '00-24');
    days.set(date, {
      tmax: number(elements(temps, 'maxima')[0]?.body), tmin: number(elements(temps, 'minima')[0]?.body),
      code, pop: whole?.value ?? (pops.length ? Math.max(...pops.map((p) => p.value!)) : undefined),
    });
  }
  return days;
}

/**
 * Lleva la curva horaria de los días completos a la mínima y máxima de AEMET (las de la lista de 7 días).
 * La corrección se fija en la hora más fría y la más cálida y se reparte entre ellas para no dejar escalones.
 */
export function fitToDaily(times: string[], temps: number[], days: Map<string, Day>): number[] {
  const byDate = new Map<string, number[]>();
  times.forEach((t, i) => {
    const date = t.slice(0, 10);
    byDate.set(date, [...(byDate.get(date) ?? []), i]);
  });
  const anchors = new Map<number, number>();
  const limits = new Map<string, [number, number]>();
  for (const [date, idx] of byDate) {
    const { tmin, tmax } = days.get(date) ?? {};
    if (idx.length < 23 || tmin == null || tmax == null) { anchors.set(idx[idx.length - 1], 0); continue; }
    limits.set(date, [tmin, tmax]);
    const low = idx.reduce((a, b) => (temps[b] < temps[a] ? b : a));
    const high = idx.reduce((a, b) => (temps[b] > temps[a] ? b : a));
    anchors.set(low, tmin - temps[low]);
    anchors.set(high, tmax - temps[high]);
  }
  const points = [...anchors.keys()].sort((a, b) => a - b);
  return temps.map((temp, i) => {
    const limit = limits.get(times[i].slice(0, 10));
    if (!limit) return temp;
    const before = points.findLast((p) => p <= i) ?? points[0];
    const after = points.find((p) => p >= i) ?? points[points.length - 1];
    const part = after === before ? 0 : (i - before) / (after - before);
    const delta = anchors.get(before)! + (anchors.get(after)! - anchors.get(before)!) * part;
    return Math.round(Math.min(limit[1], Math.max(limit[0], temp + delta)) * 10) / 10;
  });
}

const RAIN = new Set([61, 63, 95]);

/** Copia de la previsión de Open-Meteo con lo que da AEMET encima. */
export function applyAemet<T extends { current: any; hourly: any; daily: any }>(base: T, aemet: Aemet): T {
  const hourly = { ...base.hourly }, daily = { ...base.daily }, current = { ...base.current };
  for (const name of ['temperature_2m', 'relative_humidity_2m', 'weather_code', 'precipitation_probability']) hourly[name] = [...base.hourly[name]];
  for (const name of ['temperature_2m_max', 'temperature_2m_min', 'weather_code', 'precipitation_probability_max']) daily[name] = [...base.daily[name]];

  // Lluvia o tormenta de AEMET en una hora en la que los modelos no ven agua: se muestra cubierto
  const sky = (code: number, mm: number) => (RAIN.has(code) && mm < 0.2 ? 3 : code);

  hourly.time.forEach((t: string, i: number) => {
    const h = aemet.hours.get(t);
    if (!h) return;
    if (h.temp != null) hourly.temperature_2m[i] = h.temp;
    if (h.hum != null) hourly.relative_humidity_2m[i] = h.hum;
    if (h.code != null) hourly.weather_code[i] = sky(h.code, hourly.precipitation[i] ?? 0);
    if (h.pop != null) hourly.precipitation_probability[i] = h.pop;
  });
  hourly.temperature_2m = fitToDaily(hourly.time, hourly.temperature_2m, aemet.days);

  daily.time.forEach((date: string, i: number) => {
    const d = aemet.days.get(date);
    if (!d) return;
    if (d.tmax != null) daily.temperature_2m_max[i] = d.tmax;
    if (d.tmin != null) daily.temperature_2m_min[i] = d.tmin;
    if (d.code != null) daily.weather_code[i] = d.code;
    if (d.pop != null) daily.precipitation_probability_max[i] = d.pop;
  });

  const now = aemet.hours.get(`${current.time.slice(0, 13)}:00`);
  if (now?.temp != null) {
    current.apparent_temperature = Math.round((current.apparent_temperature + now.temp - current.temperature_2m) * 10) / 10;
    current.temperature_2m = now.temp;
  }
  if (now?.hum != null) current.relative_humidity_2m = now.hum;
  if (now?.code != null) current.weather_code = sky(now.code, current.precipitation ?? 0);
  return { ...base, current, hourly, daily };
}

const cache = new Map<string, { at: number; data: Aemet }>();
const failed = new Map<string, number>();
const pending = new Map<string, Promise<Aemet | null>>();

async function xml(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`aemet ${res.status}`);
  return new TextDecoder('iso-8859-15').decode(await res.arrayBuffer());
}

async function load(code: string): Promise<Aemet | null> {
  const hit = cache.get(code);
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.data;
  const stale = hit && Date.now() - hit.at < 6 * 3600_000 ? hit.data : null;
  if (Date.now() - (failed.get(code) ?? 0) < 10 * 60_000) return stale;
  try {
    const [h, d] = await Promise.all([
      xml(`https://www.aemet.es/xml/municipios_h/localidad_h_${code}.xml`),
      xml(`https://www.aemet.es/xml/municipios/localidad_${code}.xml`),
    ]);
    const data = { hours: parseHourly(h), days: parseDaily(d) };
    if (!data.days.size) throw new Error('aemet sin datos');
    if (cache.size > 1000) cache.delete(cache.keys().next().value!);
    cache.set(code, { at: Date.now(), data });
    return data;
  } catch (e) {
    if (failed.size > 1000) failed.clear();
    failed.set(code, Date.now());
    console.error('prevision aemet', code, e instanceof Error ? e.message : e);
    return stale;
  }
}

/** `area` es el id de GeoNames del municipio (admin3_id). Devuelve null si no hay predicción de AEMET. */
export function aemetFor(country?: string, area?: number): Promise<Aemet | null> {
  const code = country === 'ES' && area ? (codes as Record<string, string>)[area] : undefined;
  if (!code) return Promise.resolve(null);
  let p = pending.get(code);
  if (!p) pending.set(code, (p = load(code).finally(() => pending.delete(code))));
  return p;
}
