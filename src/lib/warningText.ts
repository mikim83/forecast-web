import { fmt, type Lang } from './i18n';
import type { Level, Warning } from './warnings';

export const L = {
  ca: { warning: 'Avís', levels: { yellow: 'groc', orange: 'taronja', red: 'vermell' }, title: 'Avisos a', close: 'Tanca', source: 'Font', official: 'veure l’avís oficial', more: 'més' },
  es: { warning: 'Aviso', levels: { yellow: 'amarillo', orange: 'naranja', red: 'rojo' }, title: 'Avisos en', close: 'Cerrar', source: 'Fuente', official: 'ver el aviso oficial', more: 'más' },
  en: { warning: 'warning', levels: { yellow: 'Yellow', orange: 'Orange', red: 'Red' }, title: 'Warnings for', close: 'Close', source: 'Source', official: 'see the official warning', more: 'more' },
};

export const label = (level: Level, lang: Lang) =>
  lang === 'en' ? `${L.en.levels[level]} ${L.en.warning}` : `${L[lang].warning} ${L[lang].levels[level]}`;

/** Instante ISO a la hora local del lugar, en el mismo formato que Open-Meteo. */
const local = (ms: number, timeZone: string) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(ms).replace(' ', 'T');

/** Sitúa cada aviso sobre las horas y los días de la previsión. */
export function place(list: Warning[], timeZone: string, hours: string[], days: string[], lang: Lang) {
  const when = (s: string) => fmt(s, lang, { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  return list.map((w) => {
    const start = local(Date.parse(w.start), timeZone), end = local(Date.parse(w.end), timeZone);
    const lastDay = local(Date.parse(w.end) - 60_000, timeZone).slice(0, 10);
    const affected = hours.map((h, i) => (h.slice(0, 13) >= start.slice(0, 13) && h < end ? i : -1)).filter((i) => i >= 0);
    return {
      ...w,
      title: `${label(w.level, lang)} · ${w.kind}`,
      when: `${when(start)} – ${when(end)}`,
      from: affected[0] ?? -1,
      to: affected.at(-1) ?? -1,
      days: days.map((d) => d >= start.slice(0, 10) && d <= lastDay),
    };
  });
}
export type Placed = ReturnType<typeof place>[number];
