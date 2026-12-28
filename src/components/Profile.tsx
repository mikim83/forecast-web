import { useId, useState } from 'react';
import { T, sky, compass, num, fmt, type Lang } from '../lib/i18n';

type H = { time: string[]; temperature_2m: number[]; precipitation: number[]; precipitation_probability: number[]; weather_code: number[]; wind_speed_10m: number[]; wind_direction_10m: number[]; is_day: number[] };

const STEP = 26, TOP = 40, RELIEF = 190, WIND = 44, BASE = TOP + RELIEF;

/** Las 48 horas dibujadas como un perfil topográfico: la temperatura es el relieve. */
export default function Profile({ hourly: h, lang }: { hourly: H; lang: Lang }) {
  const [sel, setSel] = useState(0);
  const t = T[lang];
  const n = h.time.length;
  const id = useId().replace(/:/g, '');
  // Sin lluvia prevista, la franja de lluvia desaparece
  const RAIN = h.precipitation.some((p) => p > 0) ? 60 : 8;
  const W = n * STEP, HEIGHT = BASE + RAIN + WIND + 26;
  const lo = Math.floor(Math.min(...h.temperature_2m) / 2) * 2 - 4;
  const hi = Math.ceil(Math.max(...h.temperature_2m) / 2) * 2 + 1;
  const x = (i: number) => i * STEP + STEP / 2;
  const y = (v: number) => BASE - ((v - lo) / (hi - lo)) * RELIEF;
  const points = h.temperature_2m.map((v, i) => `L${x(i)} ${y(v).toFixed(1)}`).join(' ');
  const ridge = `M0 ${y(h.temperature_2m[0]).toFixed(1)} ${points} L${W} ${y(h.temperature_2m[n - 1]).toFixed(1)}`;
  const area = `${ridge} L${W} ${BASE} L0 ${BASE} Z`;
  const rainMax = Math.max(4, ...h.precipitation);
  const step = hi - lo > 16 ? 4 : 2;
  const levels: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) levels.push(v);
  const pick = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setSel(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * W / STEP))));
  };
  const move = (i: number, box: HTMLElement) => {
    const next = Math.max(0, Math.min(n - 1, i));
    setSel(next);
    if (x(next) < box.scrollLeft + 30 || x(next) > box.scrollLeft + box.clientWidth - 30) box.scrollLeft = x(next) - box.clientWidth / 2;
  };
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const to = { ArrowLeft: sel - 1, ArrowRight: sel + 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    move(to, e.currentTarget);
  };
  const rainTxt = `${num(h.precipitation[sel], lang, 1)} mm · ${h.precipitation_probability[sel] ?? 0} % ${t.prob}`;

  return (
    <div className="profile">
      <p className="readout">
        <strong>{fmt(h.time[sel], lang, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</strong>
        <span className="hot">{num(h.temperature_2m[sel], lang, 1)} °C</span>
        <span>{sky(h.weather_code[sel], lang).label}</span>
        <span className="wet">{rainTxt}</span>
        <span>{compass(h.wind_direction_10m[sel], lang)} {num(h.wind_speed_10m[sel], lang)} km/h</span>
      </p>
      <div className="chart">
        <svg className="axis" width="30" height={HEIGHT} aria-hidden="true">
          {levels.map((v) => <text key={v} x="26" y={y(v) + 4}>{v}°</text>)}
        </svg>
        <div className="scroll" tabIndex={0} role="slider" aria-label={t.hours} aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={sel}
          aria-valuetext={`${fmt(h.time[sel], lang, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}: ${num(h.temperature_2m[sel], lang, 1)} °C, ${sky(h.weather_code[sel], lang).label}, ${rainTxt}`}
          onKeyDown={onKey}>
          <svg width={W} height={HEIGHT} viewBox={`0 0 ${W} ${HEIGHT}`} onClick={pick} onPointerMove={(e) => e.pointerType === 'mouse' && pick(e)} aria-hidden="true">
          <defs>
            <clipPath id={`terrain${id}`}><path d={area} /></clipPath>
            <pattern id={`hatch${id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" className="hatch" />
            </pattern>
          </defs>
          {h.is_day.map((d, i) => d ? null : <rect key={i} x={i * STEP} y={TOP - 14} width={STEP + 0.5} height={BASE - TOP + 14} fill={`url(#hatch${id})`} />)}
          {levels.map((v) => <line key={v} x1="0" x2={W} y1={y(v)} y2={y(v)} className="grid" />)}
          <path d={area} className="land" />
          <g clipPath={`url(#terrain${id})`}>
            {Array.from({ length: 12 }, (_, k) => <path key={k} d={ridge} transform={`translate(0 ${(k + 1) * 14})`} className="contour" />)}
          </g>
          <path d={ridge} className="ridge" />
          <line x1={x(sel)} x2={x(sel)} y1={TOP - 14} y2={HEIGHT - 18} className="cursor" />
          {h.time.map((time, i) => {
            const rain = h.precipitation[i];
            const rh = (rain / rainMax) * (RAIN - 22);
            const midnight = time.endsWith('T00:00');
            return (
              <g key={time}>
                {midnight && <>
                  <line x1={i * STEP} x2={i * STEP} y1="14" y2={HEIGHT} className="daybreak" />
                  <text x={i * STEP + 5} y="14" className="dayname">{fmt(time, lang, { weekday: 'long', day: 'numeric' })}</text>
                </>}
                {rain > 0 && <rect x={x(i) - 8} y={BASE + 1} width="16" height={Math.max(2, rh)} className="drop" />}
                {rain >= 0.5 && <text x={x(i)} y={BASE + rh + 14} className="mm">{num(rain, lang, 1)}</text>}
                {i % 3 === 0 && <>
                  <text x={x(i)} y={y(h.temperature_2m[i]) - 10} className="temp">{num(h.temperature_2m[i], lang)}°</text>
                  <path d="M0 -8 L0 8 M-4 3 L0 8 L4 3" className="arrow" transform={`translate(${x(i)} ${BASE + RAIN + 14}) rotate(${h.wind_direction_10m[i]})`} />
                  <text x={x(i)} y={BASE + RAIN + 36} className="mm">{num(h.wind_speed_10m[i], lang)}</text>
                  <text x={x(i)} y={HEIGHT - 4} className="hour">{time.slice(11, 13)}h</text>
                </>}
              </g>
            );
          })}
          <circle cx={x(sel)} cy={y(h.temperature_2m[sel])} r="4.5" className="marker" />
          </svg>
        </div>
      </div>
    </div>
  );
}
