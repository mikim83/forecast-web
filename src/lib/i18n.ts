export type Lang = 'es' | 'en';
export const LANGS: Lang[] = ['es', 'en'];
export const KIND: Record<Lang, string> = { es: 'tiempo', en: 'weather' };

export const T = {
  es: {
    locale: 'es-ES', brand: 'Isobara', search: 'Busca una ciudad', locate: 'Usar mi ubicación',
    locating: 'Localizando…', locateFail: 'No se ha podido obtener tu ubicación.', noResults: 'Sin resultados', searchFail: 'La búsqueda ha fallado.',
    now: 'Ahora', feels: 'Sensación', humidity: 'Humedad', wind: 'Viento', gusts: 'Rachas', pressure: 'Presión',
    uv: 'UV máx.', sunrise: 'Amanece', sunset: 'Anochece', hours: 'Próximas 48 horas', week: '7 días',
    rain: 'Lluvia', prob: 'prob.', today: 'Hoy', elevation: 'Altitud', yourLocation: 'Tu ubicación',
    near: 'Según tu conexión, estás cerca de', permalink: 'Página fija de esta ciudad',
    choose: 'No sabemos dónde estás. Busca una ciudad o usa tu ubicación.',
    notFound: 'No encontramos ese lugar.', unavailable: 'La previsión no está disponible ahora mismo. Prueba en unos minutos.',
    source: 'Datos', localTime: 'Hora local', other: 'English',
    title: (c: string) => `El tiempo en ${c}: hoy, por horas y 7 días`,
    h1: (c: string) => `El tiempo en ${c}`,
    homeTitle: 'Isobara — Previsión del tiempo de cualquier ciudad',
    homeDesc: 'Previsión por horas y a 7 días para cualquier población del mundo: temperatura, lluvia, viento y presión. Sin anuncios.',
  },
  en: {
    locale: 'en-GB', brand: 'Isobara', search: 'Search a city', locate: 'Use my location',
    locating: 'Locating…', locateFail: 'Could not get your location.', noResults: 'No results', searchFail: 'Search failed.',
    now: 'Now', feels: 'Feels like', humidity: 'Humidity', wind: 'Wind', gusts: 'Gusts', pressure: 'Pressure',
    uv: 'Max UV', sunrise: 'Sunrise', sunset: 'Sunset', hours: 'Next 48 hours', week: '7 days',
    rain: 'Rain', prob: 'chance', today: 'Today', elevation: 'Elevation', yourLocation: 'Your location',
    near: 'Your connection puts you near', permalink: 'Permanent page for this city',
    choose: 'We don’t know where you are. Search a city or use your location.',
    notFound: 'We could not find that place.', unavailable: 'The forecast is unavailable right now. Try again in a few minutes.',
    source: 'Data', localTime: 'Local time', other: 'Español',
    title: (c: string) => `${c} weather: today, hourly and 7-day forecast`,
    h1: (c: string) => `${c} weather`,
    homeTitle: 'Isobara — Weather forecast for any city',
    homeDesc: 'Hourly and 7-day forecast for any town in the world: temperature, rain, wind and pressure. No ads.',
  },
};

const WMO: [number[], string, string, string][] = [
  [[0], 'clear', 'Despejado', 'Clear'],
  [[1], 'clear', 'Casi despejado', 'Mainly clear'],
  [[2], 'partly', 'Intervalos nubosos', 'Partly cloudy'],
  [[3], 'cloud', 'Cubierto', 'Overcast'],
  [[45, 48], 'fog', 'Niebla', 'Fog'],
  [[51, 53, 55, 56, 57], 'drizzle', 'Llovizna', 'Drizzle'],
  [[61, 63, 66, 80, 81], 'rain', 'Lluvia', 'Rain'],
  [[65, 67, 82], 'rain', 'Lluvia fuerte', 'Heavy rain'],
  [[71, 73, 75, 77, 85, 86], 'snow', 'Nieve', 'Snow'],
  [[95, 96, 99], 'storm', 'Tormenta', 'Thunderstorm'],
];
export function sky(code: number, lang: Lang) {
  const row = WMO.find((r) => r[0].includes(code)) ?? WMO[3];
  return { icon: row[1], label: lang === 'es' ? row[2] : row[3] };
}
const COMPASS = { es: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'], en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] };
export const compass = (deg: number, lang: Lang) => COMPASS[lang][Math.round(deg / 45) % 8];

/** Las fechas de Open-Meteo ya vienen en hora local del lugar: se formatean sin convertir. */
export function fmt(local: string, lang: Lang, opts: Intl.DateTimeFormatOptions) {
  const d = new Date((local.length === 10 ? local + 'T00:00' : local) + 'Z');
  return new Intl.DateTimeFormat(T[lang].locale, { ...opts, timeZone: 'UTC' }).format(d);
}
export const num = (v: number, lang: Lang, d = 0) =>
  new Intl.NumberFormat(T[lang].locale, { maximumFractionDigits: d, minimumFractionDigits: d }).format(v);
export const langFrom = (header: string | null): Lang => (/^\s*(es|ca|gl|eu)\b/i.test(header ?? '') ? 'es' : 'en');
