import { T, sky, num, fmt, type Lang } from './i18n';
import { windFrom } from './speech';
import { region, type Place, type Forecast } from './weather';

/** Resumen en lenguaje natural: lo leen personas, buscadores y agentes. */
export function summary(p: Place, f: Forecast, lang: Lang) {
  const c = f.current, d = f.daily;
  const now = `${num(c.temperature_2m, lang)} °C`;
  const s = sky(c.weather_code, lang).label.toLowerCase();
  const max = num(d.temperature_2m_max[0], lang), min = num(d.temperature_2m_min[0], lang);
  const rainy = d.time.map((t, i) => ({ t, mm: d.precipitation_sum[i] })).filter((x) => x.mm >= 1);
  const wet = rainy.length
    ? rainy.map((x) => `${fmt(x.t, lang, { weekday: 'long' })} (${num(x.mm, lang, 1)} mm)`).join(', ')
    : null;
  if (lang === 'ca') {
    return `Ara a ${p.name}: ${now} i ${s}, amb vent ${windFrom(c.wind_direction_10m, lang)} a ${num(c.wind_speed_10m, lang)} km/h. Avui, màxima de ${max} °C i mínima de ${min} °C. ${wet ? `Dies amb pluja aquesta setmana: ${wet}.` : 'No s’esperen pluges apreciables en els pròxims 7 dies.'}`;
  }
  return lang === 'es'
    ? `Ahora en ${p.name}: ${now} y ${s}, con viento ${windFrom(c.wind_direction_10m, lang)} a ${num(c.wind_speed_10m, lang)} km/h. Hoy, máxima de ${max} °C y mínima de ${min} °C. ${wet ? `Días con lluvia esta semana: ${wet}.` : 'No se esperan lluvias apreciables en los próximos 7 días.'}`
    : `Right now in ${p.name}: ${now} and ${s}, ${windFrom(c.wind_direction_10m, lang)} wind at ${num(c.wind_speed_10m, lang)} km/h. Today’s high ${max} °C, low ${min} °C. ${wet ? `Rainy days this week: ${wet}.` : 'No significant rain expected in the next 7 days.'}`;
}

/** Frases enteras hasta el máximo que muestran los buscadores. */
export function clip(text: string, max = 160) {
  if (text.length <= max) return text;
  const end = text.lastIndexOf('. ', max - 1);
  return end > 60 ? text.slice(0, end + 1) : `${text.slice(0, text.lastIndexOf(' ', max - 1))}…`;
}

export function markdown(p: Place, f: Forecast, lang: Lang) {
  const t = T[lang], d = f.daily, h = f.hourly;
  const head = [`# ${t.title(p.name)}`, '', [region(p), `${p.latitude.toFixed(3)}, ${p.longitude.toFixed(3)}`, f.timezone].filter(Boolean).join(' · '),
    `${t.localTime}: ${f.current.time}`, '', summary(p, f, lang), ''];
  const week = [`## ${t.week}`, '', `| Date | Sky | Min °C | Max °C | ${t.rain} mm | ${t.wind} km/h |`, '|---|---|---|---|---|---|',
    ...d.time.map((x, i) => `| ${x} | ${sky(d.weather_code[i], lang).label} | ${d.temperature_2m_min[i]} | ${d.temperature_2m_max[i]} | ${d.precipitation_sum[i]} | ${d.wind_speed_10m_max[i]} |`)];
  const hours = ['', `## ${t.hours}`, '', `| Time | °C | ${t.humidity} % | ${t.rain} mm | % | ${t.wind} km/h |`, '|---|---|---|---|---|---|',
    ...h.time.map((x, i) => `| ${x} | ${h.temperature_2m[i]} | ${h.relative_humidity_2m[i] ?? '-'} | ${h.precipitation[i]} | ${h.precipitation_probability[i] ?? '-'} | ${h.wind_speed_10m[i]} |`)];
  return [...head, ...week, ...hours, '', `${t.source}: ${f.official ? 'AEMET (aemet.es) · ' : ''}Open-Meteo.com (CC BY 4.0)`, ''].join('\n');
}
