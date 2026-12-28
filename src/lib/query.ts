import type { Lang } from './i18n';
import { searchPlaces, postcodePlace, type Place } from './weather';

/**
 * Consulta directa por URL:
 *   ?lat=41.39&lon=2.16   ?coords=41.39,2.16
 *   ?zip=28013            ?cp=10001&country=US   (alias: postcode)
 * Devuelve undefined si la URL no pide nada, null si lo pedido no existe.
 */
export async function placeFromQuery(s: URLSearchParams, lang: Lang, visitorCountry: string | null): Promise<Place | null | undefined> {
  const coords = s.get('coords') ?? (s.has('lat') || s.has('lon') ? `${s.get('lat')},${s.get('lon')}` : null);
  if (coords !== null) {
    const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(coords);
    if (!m) return null;
    const latitude = Number(m[1]), longitude = Number(m[2]);
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
    const name = (s.get('n') ?? '').trim().slice(0, 60) || `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`;
    return { name, latitude, longitude };
  }
  const zip = (s.get('zip') ?? s.get('cp') ?? s.get('postcode'))?.trim();
  if (zip === undefined) return undefined;
  if (!/^[\p{L}\p{N}][\p{L}\p{N} -]{1,11}$/u.test(zip)) return null;
  const asked = (s.get('country') ?? s.get('cc') ?? '').toUpperCase();
  if (asked) return /^[A-Z]{2}$/.test(asked) ? postcodePlace(zip, asked, lang) : null;
  // Sin país: primero el del visitante; si no, la primera coincidencia mundial
  const local = /^[A-Z]{2}$/.test(visitorCountry ?? '') ? await postcodePlace(zip, visitorCountry!, lang) : null;
  return local ?? (await searchPlaces(zip, lang))[0] ?? null;
}
