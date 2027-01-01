import type { APIRoute } from 'astro';
import { cityCard, defaultCard } from '../../../lib/card';
import { isLang } from '../../../lib/i18n';
import { placeById, forecast } from '../../../lib/weather';

const cache = new Map<string, { at: number; png: Uint8Array }>();

export const GET: APIRoute = async ({ params }) => {
  const lang = params.lang;
  if (!isLang(lang)) return new Response('Not found', { status: 404 });
  const id = params.id!;
  if (id !== 'default' && !/^\d{1,10}$/.test(id)) return new Response('Not found', { status: 404 });
  const key = `${lang}/${id}`;
  let hit = cache.get(key);
  if (!hit || Date.now() - hit.at > 30 * 60_000) {
    try {
      let png: Uint8Array;
      if (id === 'default') png = defaultCard(lang);
      else {
        const p = await placeById(Number(id), lang);
        if (!p) return new Response('Not found', { status: 404 });
        png = cityCard(p, await forecast(p.latitude, p.longitude, p.country_code, p.admin3_id), lang);
      }
      if (cache.size > 300) cache.delete(cache.keys().next().value!);
      cache.set(key, (hit = { at: Date.now(), png }));
    } catch (e) {
      console.error('og', key, e);
      return new Response('Unavailable', { status: 503 });
    }
  }
  return new Response(new Uint8Array(hit.png), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=1800' } });
};
