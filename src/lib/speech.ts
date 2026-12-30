/** Textos para lectores de pantalla: frases completas donde la vista usa columnas, siglas y símbolos. */
import { fmt, num, sky, type Lang } from './i18n';
import type { Forecast } from './weather';
import type { Placed } from './warningText';

const WIND = {
  ca: ['del nord', 'del nord-est', 'de l’est', 'del sud-est', 'del sud', 'del sud-oest', 'de l’oest', 'del nord-oest'],
  es: ['del norte', 'del noreste', 'del este', 'del sureste', 'del sur', 'del suroeste', 'del oeste', 'del noroeste'],
  en: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'],
};
/** "del noroeste" / "north-west" */
export const windFrom = (deg: number, lang: Lang) => WIND[lang][((Math.round(deg / 45) % 8) + 8) % 8];

const S = {
  ca: { min: 'mínima', max: 'màxima', deg: 'graus', dry: 'sense pluja', rain: (v: string) => `${v} mil·límetres de pluja`, prob: (v: number) => `probabilitat de pluja ${v} %`, wind: (d: string, v: string) => `vent ${d} fins a ${v} quilòmetres per hora`, hourly: 'Previsió hora per hora', cols: ['Hora', 'Temperatura', 'Cel', 'Humitat', 'Pluja', 'Probabilitat de pluja', 'Vent', 'Avisos'], none: 'cap' },
  es: { min: 'mínima', max: 'máxima', deg: 'grados', dry: 'sin lluvia', rain: (v: string) => `${v} milímetros de lluvia`, prob: (v: number) => `probabilidad de lluvia ${v} %`, wind: (d: string, v: string) => `viento ${d} hasta ${v} kilómetros por hora`, hourly: 'Previsión hora por hora', cols: ['Hora', 'Temperatura', 'Cielo', 'Humedad', 'Lluvia', 'Probabilidad de lluvia', 'Viento', 'Avisos'], none: 'ninguno' },
  en: { min: 'low', max: 'high', deg: 'degrees', dry: 'no rain', rain: (v: string) => `${v} millimetres of rain`, prob: (v: number) => `${v} % chance of rain`, wind: (d: string, v: string) => `${d} wind up to ${v} kilometres per hour`, hourly: 'Hour-by-hour forecast', cols: ['Time', 'Temperature', 'Sky', 'Humidity', 'Rain', 'Chance of rain', 'Wind', 'Warnings'], none: 'none' },
};
export const speech = (lang: Lang) => S[lang];

export function daySentence(f: Forecast, i: number, lang: Lang, today: string, alerts: Placed[]) {
  const t = S[lang], d = f.daily;
  const mm = d.precipitation_sum[i], prob = d.precipitation_probability_max[i];
  return [
    `${i === 0 ? today : fmt(d.time[i], lang, { weekday: 'long', day: 'numeric' })}: ${sky(d.weather_code[i], lang).label}`,
    `${t.min} ${num(d.temperature_2m_min[i], lang)} ${t.deg}, ${t.max} ${num(d.temperature_2m_max[i], lang)}`,
    mm > 0 ? t.rain(num(mm, lang, 1)) : t.dry,
    ...(prob != null ? [t.prob(prob)] : []),
    t.wind(windFrom(d.wind_direction_10m_dominant[i], lang), num(d.wind_speed_10m_max[i], lang)),
    ...new Set(alerts.filter((a) => a.days[i]).map((a) => a.title)),
  ].join('. ') + '.';
}
