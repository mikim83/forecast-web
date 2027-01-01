import type { APIRoute } from 'astro';
import { isLang } from '../../../lib/i18n';
import { placeById, forecast } from '../../../lib/weather';

export const GET: APIRoute = async ({ params, url }) => {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'X-Robots-Tag': 'noindex' };
  const fail = (status: number, error: string) => new Response(JSON.stringify({ error }), { status, headers });
  if (!/^\d{1,10}$/.test(params.id ?? '')) return fail(400, 'invalid id');
  try {
    const q = url.searchParams.get('lang');
    const lang = isLang(q) ? q : 'en';
    const p = await placeById(Number(params.id), lang);
    if (!p) return fail(404, 'unknown place');
    const f = await forecast(p.latitude, p.longitude, p.country_code, p.admin3_id);
    const place = { id: p.id, name: p.name, region: p.admin1, country: p.country, country_code: p.country_code, latitude: p.latitude, longitude: p.longitude, timezone: f.timezone };
    return new Response(JSON.stringify({ place, ...f, attribution: f.official ? 'AEMET (aemet.es) · Open-Meteo.com (CC BY 4.0)' : 'Open-Meteo.com (CC BY 4.0)' }), { headers: { ...headers, 'Cache-Control': 'public, max-age=600' } });
  } catch {
    return fail(503, 'unavailable');
  }
};
