import type { APIRoute } from 'astro';
import { KIND, type Lang } from '../../../lib/i18n';
import { placeById, forecast, idFromSlug } from '../../../lib/weather';
import { markdown } from '../../../lib/text';

export const GET: APIRoute = async ({ params }) => {
  const lang = params.lang as Lang;
  if (!KIND[lang] || params.kind !== KIND[lang]) return new Response('Not found', { status: 404 });
  try {
    const id = idFromSlug(params.place!);
    const place = id ? await placeById(id, lang) : null;
    if (!place) return new Response('Not found', { status: 404 });
    const body = markdown(place, await forecast(place.latitude, place.longitude, place.country_code, place.admin3_id), lang);
    return new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8', 'Cache-Control': 'public, max-age=600', 'X-Robots-Tag': 'noindex' } });
  } catch {
    return new Response('Unavailable', { status: 503, headers: { 'Retry-After': '300' } });
  }
};
