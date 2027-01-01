export type Lang = 'ca' | 'es' | 'en';
export const LANGS: Lang[] = ['ca', 'es', 'en'];
export const KIND: Record<Lang, string> = { ca: 'temps', es: 'tiempo', en: 'weather' };
export const NAME: Record<Lang, string> = { ca: 'Català', es: 'Castellano', en: 'English' };
export const OG_LOCALE: Record<Lang, string> = { ca: 'ca_ES', es: 'es_ES', en: 'en_GB' };
export const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);

export const T = {
  ca: {
    locale: 'ca-ES', brand: 'Calima', search: 'Cerca una ciutat', locate: 'Fes servir la meva ubicació',
    locating: 'Localitzant…', locateFail: 'No s’ha pogut obtenir la teva ubicació.', noResults: 'Sense resultats', searchFail: 'La cerca ha fallat.',
    found: (n: number) => (n === 1 ? '1 resultat' : `${n} resultats`),
    now: 'Ara', feels: 'Sensació', humidity: 'Humitat', wind: 'Vent', gusts: 'Ratxes', pressure: 'Pressió',
    uv: 'UV màx.', sunrise: 'Sortida del sol', sunset: 'Posta de sol', hours: 'Pròximes 48 hores', week: '7 dies',
    rain: 'Pluja', prob: 'prob.', today: 'Avui', elevation: 'Altitud', yourLocation: 'La teva ubicació',
    near: 'Segons la teva connexió, ets a prop de', permalink: 'Pàgina fixa d’aquesta ciutat',
    choose: 'No sabem on ets. Cerca una ciutat o fes servir la teva ubicació.',
    notFound: 'No hem trobat aquest lloc.', unavailable: 'La previsió no està disponible ara mateix. Torna-ho a provar d’aquí a uns minuts.',
    source: 'Dades', model: 'Model: selecció automàtica d’Open-Meteo (ECMWF, ICON, GFS, Météo-France i altres, segons la zona)', updated: 'Darrera actualització',
    verified: (m: string, c: string) => `Model: ${m} per a la temperatura i el vent de les pròximes 48 h (el que menys error ha tingut a ${c} els darrers 90 dies). La resta, selecció automàtica d’Open-Meteo`, localTime: 'Hora local',
    official: 'Màximes, mínimes, cel i probabilitat de pluja, i temperatura i humitat hora a hora dels primers dies: AEMET. La resta, Open-Meteo',
    title: (c: string) => `El temps a ${c}: avui, per hores i 7 dies`,
    homeTitle: 'Calima — Previsió del temps de qualsevol ciutat',
    homeDesc: 'Previsió per hores i a 7 dies per a qualsevol població del món: temperatura, pluja, vent i pressió. Sense anuncis.',
  },
  es: {
    locale: 'es-ES', brand: 'Calima', search: 'Busca una ciudad', locate: 'Usar mi ubicación',
    locating: 'Localizando…', locateFail: 'No se ha podido obtener tu ubicación.', noResults: 'Sin resultados', searchFail: 'La búsqueda ha fallado.',
    found: (n: number) => (n === 1 ? '1 resultado' : `${n} resultados`),
    now: 'Ahora', feels: 'Sensación', humidity: 'Humedad', wind: 'Viento', gusts: 'Rachas', pressure: 'Presión',
    uv: 'UV máx.', sunrise: 'Amanece', sunset: 'Anochece', hours: 'Próximas 48 horas', week: '7 días',
    rain: 'Lluvia', prob: 'prob.', today: 'Hoy', elevation: 'Altitud', yourLocation: 'Tu ubicación',
    near: 'Según tu conexión, estás cerca de', permalink: 'Página fija de esta ciudad',
    choose: 'No sabemos dónde estás. Busca una ciudad o usa tu ubicación.',
    notFound: 'No encontramos ese lugar.', unavailable: 'La previsión no está disponible ahora mismo. Prueba en unos minutos.',
    source: 'Datos', model: 'Modelo: selección automática de Open-Meteo (ECMWF, ICON, GFS, Météo-France y otros, según la zona)', updated: 'Última actualización',
    verified: (m: string, c: string) => `Modelo: ${m} para temperatura y viento en las próximas 48 h (el que menos error ha tenido en ${c} en los últimos 90 días). El resto, selección automática de Open-Meteo`, localTime: 'Hora local',
    official: 'Máximas, mínimas, cielo y probabilidad de lluvia, y temperatura y humedad hora a hora de los primeros días: AEMET. El resto, Open-Meteo',
    title: (c: string) => `El tiempo en ${c}: hoy, por horas y 7 días`,
    homeTitle: 'Calima — Previsión del tiempo de cualquier ciudad',
    homeDesc: 'Previsión por horas y a 7 días para cualquier población del mundo: temperatura, lluvia, viento y presión. Sin anuncios.',
  },
  en: {
    locale: 'en-GB', brand: 'Calima', search: 'Search a city', locate: 'Use my location',
    locating: 'Locating…', locateFail: 'Could not get your location.', noResults: 'No results', searchFail: 'Search failed.',
    found: (n: number) => (n === 1 ? '1 result' : `${n} results`),
    now: 'Now', feels: 'Feels like', humidity: 'Humidity', wind: 'Wind', gusts: 'Gusts', pressure: 'Pressure',
    uv: 'Max UV', sunrise: 'Sunrise', sunset: 'Sunset', hours: 'Next 48 hours', week: '7 days',
    rain: 'Rain', prob: 'chance', today: 'Today', elevation: 'Elevation', yourLocation: 'Your location',
    near: 'Your connection puts you near', permalink: 'Permanent page for this city',
    choose: 'We don’t know where you are. Search a city or use your location.',
    notFound: 'We could not find that place.', unavailable: 'The forecast is unavailable right now. Try again in a few minutes.',
    source: 'Data', model: 'Model: Open-Meteo automatic selection (ECMWF, ICON, GFS, Météo-France and others, by area)', updated: 'Last updated',
    verified: (m: string, c: string) => `Model: ${m} for temperature and wind over the next 48 h (lowest error in ${c} over the last 90 days). Everything else, Open-Meteo automatic selection`, localTime: 'Local time',
    official: 'Highs, lows, sky and chance of rain, plus hourly temperature and humidity for the first days: AEMET (Spain’s weather agency). Everything else, Open-Meteo',
    title: (c: string) => `${c} weather: today, hourly and 7-day forecast`,
    homeTitle: 'Calima — Weather forecast for any city',
    homeDesc: 'Hourly and 7-day forecast for any town in the world: temperature, rain, wind and pressure. No ads.',
  },
};

const WMO: [number[], string, string, string, string][] = [
  [[0], 'clear', 'Serè', 'Despejado', 'Clear'],
  [[1], 'clear', 'Quasi serè', 'Casi despejado', 'Mainly clear'],
  [[2], 'partly', 'Intervals de núvols', 'Intervalos nubosos', 'Partly cloudy'],
  [[3], 'cloud', 'Cobert', 'Cubierto', 'Overcast'],
  [[45, 48], 'fog', 'Boira', 'Niebla', 'Fog'],
  [[51, 53, 55, 56, 57], 'drizzle', 'Plugim', 'Llovizna', 'Drizzle'],
  [[61, 63, 66, 80, 81], 'rain', 'Pluja', 'Lluvia', 'Rain'],
  [[65, 67, 82], 'rain', 'Pluja forta', 'Lluvia fuerte', 'Heavy rain'],
  [[71, 73, 75, 77, 85, 86], 'snow', 'Neu', 'Nieve', 'Snow'],
  [[95, 96, 99], 'storm', 'Tempesta', 'Tormenta', 'Thunderstorm'],
];
export function sky(code: number, lang: Lang) {
  const row = WMO.find((r) => r[0].includes(code)) ?? WMO[3];
  return { icon: row[1], label: { ca: row[2], es: row[3], en: row[4] }[lang] };
}
const COMPASS = { ca: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'], es: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'], en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] };
export const compass = (deg: number, lang: Lang) => COMPASS[lang][Math.round(deg / 45) % 8];

/** Las fechas de Open-Meteo ya vienen en hora local del lugar: se formatean sin convertir. */
export function fmt(local: string, lang: Lang, opts: Intl.DateTimeFormatOptions) {
  const d = new Date((local.length === 10 ? local + 'T00:00' : local) + 'Z');
  return new Intl.DateTimeFormat(T[lang].locale, { ...opts, timeZone: 'UTC' }).format(d);
}
export function num(v: number, lang: Lang, d = 0) {
  // Entre -1 y 0 se muestra un decimal: "-0" no existe y "0" ocultaría que hiela
  const digits = v < 0 && v > -1 ? Math.max(d, 1) : d;
  const zero = Number(v.toFixed(digits)) === 0;
  const shown = zero ? d : digits;
  return new Intl.NumberFormat(T[lang].locale, { maximumFractionDigits: shown, minimumFractionDigits: shown }).format(zero ? 0 : v);
}
/** Idioma principal del navegador: catalán, castellano o inglés; cualquier otro, inglés. */
export function langFrom(header: string | null): Lang {
  const preferred = (header ?? '').split(',')
    .map((part, i) => { const [tag, q] = part.trim().split(';q='); return { tag: tag.split('-')[0].toLowerCase(), q: q ? Number(q) : 1, i }; })
    .sort((a, b) => b.q - a.q || a.i - b.i)[0]?.tag;
  return isLang(preferred) ? preferred : 'en';
}
