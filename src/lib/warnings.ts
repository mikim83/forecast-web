/**
 * Avisos oficiales que afectan a un punto: AEMET (España), NWS (EE. UU.) y Environment Canada.
 * `null` significa "no lo sabemos" (país sin cobertura o fuente caída), nunca "no hay avisos".
 */
import { gunzipSync } from 'node:zlib';
import type { Lang } from './i18n';
import { charge } from './quota';

export type Level = 'yellow' | 'orange' | 'red';
export interface Warning {
  level: Level;
  /** Fenómeno, ya en el idioma de la página cuando la fuente lo permite. */
  kind: string;
  description: string;
  instruction: string;
  start: string;
  end: string;
  source: string;
  url: string;
}

const TTL = 10 * 60_000;
const RANK: Record<Level, number> = { red: 3, orange: 2, yellow: 1 };
const UA = { 'User-Agent': 'calima-weather', Accept: 'application/geo+json, application/json' };

type Ring = [number, number][]; // [lat, lon]

function inside(lat: number, lon: number, ring: Ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ay, ax] = ring[i], [by, bx] = ring[j];
    if ((ay > lat) !== (by > lat) && lon < ((bx - ax) * (lat - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

const get = async (url: string, headers: Record<string, string> = UA) => {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`upstream ${res.status}`);
  return res;
};

// ---------- AEMET: RSS público (un CAP por zona) y, de respaldo, el paquete de OpenData ----------

const KIND: Record<string, Record<Lang, string>> = {
  VI: { ca: 'Vent', es: 'Viento', en: 'Wind' },
  PR: { ca: 'Pluja', es: 'Lluvia', en: 'Rain' },
  NE: { ca: 'Neu', es: 'Nevadas', en: 'Snow' },
  TO: { ca: 'Tempestes', es: 'Tormentas', en: 'Thunderstorms' },
  NI: { ca: 'Boira', es: 'Niebla', en: 'Fog' },
  CO: { ca: 'Fenòmens costaners', es: 'Fenómenos costeros', en: 'Coastal event' },
  AT: { ca: 'Temperatures altes', es: 'Temperaturas máximas', en: 'High temperatures' },
  BT: { ca: 'Temperatures baixes', es: 'Temperaturas mínimas', en: 'Low temperatures' },
  VS: { ca: 'Pols en suspensió', es: 'Polvo en suspensión', en: 'Airborne dust' },
  DH: { ca: 'Desglaç', es: 'Deshielo', en: 'Thaw' },
  GA: { ca: 'Galernes', es: 'Galernas', en: 'Squalls' },
  AL: { ca: 'Allaus', es: 'Aludes', en: 'Avalanches' },
  RI: { ca: 'Rissagues', es: 'Rissagas', en: 'Meteotsunami' },
};
const AEMET_LEVEL: Record<string, Level> = { amarillo: 'yellow', naranja: 'orange', rojo: 'red' };

interface Zone {
  level: Level; code: string; start: string; end: string; ring: Ring[];
  text: Record<'es' | 'en', { event: string; description: string; instruction: string }>;
}

const tag = (xml: string, name: string) =>
  (new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml)?.[1] ?? '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
const param = (xml: string, name: string) => new RegExp(`<valueName>${name}</valueName>\\s*<value>([^<]*)`).exec(xml)?.[1] ?? '';

/** Lector mínimo de tar: es todo lo que hace falta del formato. */
function untar(buf: Buffer) {
  const files: string[] = [];
  for (let at = 0; at + 512 <= buf.length && buf[at];) {
    const size = parseInt(buf.toString('ascii', at + 124, at + 136), 8) || 0;
    files.push(buf.toString('utf8', at + 512, at + 512 + size));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

function parseCap(xml: string): Zone | null {
  if (tag(xml, 'status') !== 'Actual' || tag(xml, 'msgType') === 'Cancel') return null;
  const infos = xml.match(/<info>[\s\S]*?<\/info>/g) ?? [];
  const es = infos.find((i) => tag(i, 'language').startsWith('es'));
  if (!es || tag(es, 'responseType') === 'AllClear') return null;
  const en = infos.find((i) => tag(i, 'language').startsWith('en')) ?? es;
  const level = AEMET_LEVEL[param(es, 'AEMET-Meteoalerta nivel')]; // "verde" = sin aviso
  if (!level) return null;
  const ring = [...es.matchAll(/<polygon>([^<]+)<\/polygon>/g)].map((m) => m[1].trim().split(/\s+/).map((p) => p.split(',').map(Number) as [number, number]));
  const text = (i: string) => ({ event: tag(i, 'event'), description: tag(i, 'description'), instruction: tag(i, 'instruction') });
  const eventCode = /AEMET-Meteoalerta fenomeno<\/valueName>\s*<value>([A-Z]+)/.exec(es)?.[1] ?? '';
  return { level, code: eventCode, start: tag(es, 'onset') || tag(es, 'effective'), end: tag(es, 'expires'), ring, text: { es: text(es), en: text(en) } };
}

let spain: { at: number; zones: Zone[] } | null = null;
let loading: Promise<void> | null = null;
let failedAt = 0;

const RSS = 'https://www.aemet.es/documentos_d/eltiempo/prediccion/avisos/rss/CAP_AFAE_wah_RSS.xml';
const CAP_BASE = 'https://www.aemet.es/documentos_d/eltiempo/prediccion/avisos/cap/';
/** Un CAP publicado no cambia: solo se descargan los nuevos. */
let caps = new Map<string, Zone | null>();

async function loadRss() {
  const rss = await (await get(RSS, {})).text();
  if (!rss.includes('<channel>')) throw new Error('el RSS no es válido');
  const links = [...new Set([...rss.matchAll(/<link>([^<]+)<\/link>/g)].map((m) => m[1].trim()).filter((u) => u.startsWith(CAP_BASE)))];
  const next = new Map<string, Zone | null>();
  const queue = links.slice(0, 1500);
  // Si falla uno solo se da por fallida la consulta: media lista de avisos engaña
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let url = queue.pop(); url; url = queue.pop()) {
      const known = caps.get(url);
      next.set(url, known !== undefined ? known : parseCap(await (await get(url, {})).text()));
    }
  }));
  caps = next;
  spain = { at: Date.now(), zones: [...next.values()].filter((z): z is Zone => !!z) };
}

async function loadSpain(key?: string) {
  try {
    return await loadRss();
  } catch (e) {
    if (!key) throw e;
    console.error('avisos aemet rss', (e as Error).message);
  }
  const index = await (await get('https://opendata.aemet.es/opendata/api/avisos_cap/ultimoelaborado/area/esp', { api_key: key })).json();
  // 404 de AEMET: no hay ningún boletín de avisos en vigor
  if (index.estado === 404) { spain = { at: Date.now(), zones: [] }; return; }
  if (!index.datos) throw new Error(`aemet ${index.estado}`);
  let buf: Buffer = Buffer.from(await (await get(index.datos, {})).arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
  spain = { at: Date.now(), zones: untar(buf).map(parseCap).filter((z): z is Zone => !!z) };
}

async function aemet(lat: number, lon: number, lang: Lang): Promise<Warning[] | null> {
  const key = process.env.AEMET_API_KEY;
  const age = spain ? Date.now() - spain.at : Infinity;
  if (age > TTL && !loading && Date.now() - failedAt > 2 * 60_000) {
    loading = loadSpain(key)
      .catch((e) => { failedAt = Date.now(); console.error('avisos aemet', e.message); })
      .finally(() => { loading = null; });
  }
  // Con datos algo viejos se responde ya y se refresca por detrás; sin ellos se espera
  if (age > 6 * TTL && loading) await loading;
  if (!spain || Date.now() - spain.at > 3 * 3600_000) return null;
  return spain.zones
    .filter((z) => z.ring.some((r) => inside(lat, lon, r)))
    .map((z) => {
      const t = z.text[lang === 'en' ? 'en' : 'es'];
      return {
        level: z.level, kind: KIND[z.code]?.[lang] ?? t.event, description: t.description, instruction: t.instruction,
        start: z.start, end: z.end, source: 'AEMET', url: 'https://www.aemet.es/es/eltiempo/prediccion/avisos',
      };
    });
}

// ---------- NWS y Environment Canada: preguntan por coordenadas ----------

const NWS_LEVEL: Record<string, Level> = { Extreme: 'red', Severe: 'orange', Moderate: 'yellow', Minor: 'yellow' };

async function nws(lat: number, lon: number): Promise<Warning[]> {
  const r = await (await get(`https://api.weather.gov/alerts/active?point=${lat},${lon}`)).json();
  return (r.features ?? [])
    .map((f: any) => f.properties)
    .filter((p: any) => p.status === 'Actual' && p.messageType !== 'Cancel' && NWS_LEVEL[p.severity])
    .map((p: any) => ({
      level: NWS_LEVEL[p.severity], kind: p.event, description: p.description ?? '', instruction: p.instruction ?? '',
      start: p.onset ?? p.effective, end: p.ends ?? p.expires, source: 'National Weather Service (NOAA)',
      url: `https://forecast.weather.gov/MapClick.php?lat=${lat}&lon=${lon}`,
    }));
}

async function canada(lat: number, lon: number): Promise<Warning[]> {
  const box = [lon - 0.01, lat - 0.01, lon + 0.01, lat + 0.01].map((v) => v.toFixed(3)).join(',');
  const r = await (await get(`https://api.weather.gc.ca/collections/weather-alerts/items?f=json&limit=50&bbox=${box}`)).json();
  return (r.features ?? [])
    .filter((f: any) => {
      const polys = f.geometry?.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry?.coordinates ?? [];
      // GeoJSON va en [lon, lat]
      return f.properties.status_en !== 'ended' && polys.some((p: any) => inside(lat, lon, p[0].map(([x, y]: number[]) => [y, x])));
    })
    .map(({ properties: p }: any) => {
      const colour = String(p.risk_colour_en).toLowerCase();
      return {
        level: (colour in RANK ? colour : p.alert_type === 'warning' ? 'orange' : 'yellow') as Level,
        kind: String(p.alert_name_en).replace(/^./, (c) => c.toUpperCase()), description: p.alert_text_en ?? '', instruction: '',
        start: p.validity_datetime ?? p.publication_datetime, end: p.event_end_datetime ?? p.expiration_datetime,
        source: 'Environment and Climate Change Canada', url: 'https://weather.gc.ca/warnings/index_e.html',
      };
    });
}

const points = new Map<string, { at: number; list: Warning[] }>();

async function byPoint(source: typeof nws, lat: number, lon: number) {
  const key = `${source.name}:${lat},${lon}`;
  const hit = points.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.list;
  charge();
  const list = await source(lat, lon);
  if (points.size > 2000) points.delete(points.keys().next().value!);
  points.set(key, { at: Date.now(), list });
  return list;
}

export async function warningsFor(latitude: number, longitude: number, country: string | undefined, lang: Lang): Promise<Warning[] | null> {
  const lat = Number(latitude.toFixed(3)), lon = Number(longitude.toFixed(3));
  try {
    const list = country === 'ES' ? await aemet(lat, lon, lang)
      : country === 'US' || country === 'PR' ? await byPoint(nws, lat, lon)
      : country === 'CA' ? await byPoint(canada, lat, lon)
      : null;
    if (!list) return null;
    const seen = new Set<string>();
    return list
      .filter((w) => Date.parse(w.end) > Date.now() && Date.parse(w.start) < Date.now() + 7 * 86400_000)
      .filter((w) => { const k = `${w.level}|${w.kind}|${w.start}|${w.end}`; return !seen.has(k) && !!seen.add(k); })
      .sort((a, b) => RANK[b.level] - RANK[a.level] || Date.parse(a.start) - Date.parse(b.start))
      .slice(0, 8);
  } catch (e) {
    console.error('avisos', country, (e as Error).message);
    return null;
  }
}
