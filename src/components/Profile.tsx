import { useId, useState } from 'react';
import Icon from './Icon';
import { T, sky, compass, num, fmt, type Lang } from '../lib/i18n';

type H = { time: string[]; temperature_2m: number[]; relative_humidity_2m: number[]; precipitation: number[]; precipitation_probability: number[]; weather_code: number[]; wind_speed_10m: number[]; wind_direction_10m: number[]; is_day: number[] };

// Código WMO que da nombre a cada símbolo en la leyenda
const LEGEND: Record<string, number> = { clear: 0, partly: 2, cloud: 3, fog: 45, drizzle: 51, rain: 61, snow: 71, storm: 95 };

const STEP = 32, RELIEF = 190, WIND = 44, SKY = 26, HUM = 20, PROB = 20, LANE = 18;
const RANK = { yellow: 1, orange: 2, red: 3 };

type Alert = { from: number; to: number; level: 'yellow' | 'orange' | 'red'; title: string; kind: string };

/** Las 48 horas dibujadas como un perfil topográfico: la temperatura es el relieve. */
export default function Profile({ hourly: h, lang, alerts = [] }: { hourly: H; lang: Lang; alerts?: Alert[] }) {
  // Las franjas de aviso que coinciden en horas se apilan; las graves, arriba
  const ends: number[] = [];
  const bands = [...alerts].sort((a, b) => RANK[b.level] - RANK[a.level] || a.from - b.from).map((a) => {
    let lane = 0;
    while (alerts.length && ends[lane] !== undefined && alerts.some((o) => o !== a && ends[lane] >= a.from)) lane++;
    ends[lane] = Math.max(ends[lane] ?? -1, a.to);
    return { ...a, lane: Math.min(lane, 2) };
  });
  const lanes = bands.length ? Math.max(...bands.map((b) => b.lane)) + 1 : 0;
  const TOP = 40 + lanes * LANE, BASE = TOP + RELIEF;
  const explain = (e: React.MouseEvent) => { e.stopPropagation(); (document.getElementById('warnings') as HTMLDialogElement | null)?.showModal(); };
  const [sel, setSel] = useState(0);
  const t = T[lang];
  const n = h.time.length;
  const id = useId().replace(/:/g, '');
  // Sin lluvia prevista, la franja de lluvia desaparece
  const RAIN = h.precipitation.some((p) => p > 0) ? 60 : 8;
  const W = n * STEP, HEIGHT = BASE + SKY + HUM + PROB + RAIN + WIND + 26;
  // Orden bajo el relieve: cielo, humedad, probabilidad, cantidad de lluvia, viento y hora
  const HUMTOP = BASE + SKY, PROBTOP = HUMTOP + HUM, RAINTOP = PROBTOP + PROB, WINDTOP = RAINTOP + RAIN;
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

  const icons = h.weather_code.map((code, i) => {
    const { icon } = sky(code, lang);
    return !h.is_day[i] && (icon === 'clear' || icon === 'partly') ? (icon === 'clear' ? 'night' : 'partly-night') : icon;
  });
  // La leyenda solo explica los símbolos que aparecen, con su versión de noche si la hay
  const legend = Object.keys(LEGEND)
    .map((name) => ({ name, shown: [name, name === 'clear' ? 'night' : `${name}-night`].filter((i) => icons.includes(i)) }))
    .filter((l) => l.shown.length);

  return (
    <div className="profile">
      <p className="readout">
        <strong>{sel === 0 ? t.now : fmt(h.time[sel], lang, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</strong>
        <span className="hot">{num(h.temperature_2m[sel], lang, 1)} °C</span>
        <span>{sky(h.weather_code[sel], lang).label}</span>
        {h.relative_humidity_2m[sel] != null && <span>{t.humidity.toLowerCase()} {h.relative_humidity_2m[sel]} %</span>}
        <span className="wet">{rainTxt}</span>
        <span>{compass(h.wind_direction_10m[sel], lang)} {num(h.wind_speed_10m[sel], lang)} km/h</span>
        {bands.filter((b) => sel >= b.from && sel <= b.to).map((b) => <span key={b.title} className={`alert-text ${b.level}`}>⚠ {b.title}</span>)}
      </p>
      <div className="chart">
        <svg className="axis" width="30" height={HEIGHT} aria-hidden="true">
          {levels.map((v) => <text key={v} x="26" y={y(v) + 4}>{v}°</text>)}
          <text x="28" y={HUMTOP + 14} className="unit">hum.</text>
          <text x="26" y={PROBTOP + 15} className="wet unit">%</text>
          {RAIN > 8 && <text x="26" y={RAINTOP + 14} className="wet unit">mm</text>}
          <text x="28" y={WINDTOP + 36} className="unit">km/h</text>
        </svg>
        <div className="scroll" tabIndex={0} role="slider" aria-label={t.hours} aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={sel}
          aria-valuetext={`${sel === 0 ? t.now : fmt(h.time[sel], lang, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}: ${num(h.temperature_2m[sel], lang, 1)} °C, ${sky(h.weather_code[sel], lang).label}, ${rainTxt}`}
          onKeyDown={onKey}>
          <svg width={W} height={HEIGHT} viewBox={`0 0 ${W} ${HEIGHT}`} onClick={pick} onPointerMove={(e) => e.pointerType === 'mouse' && pick(e)} aria-hidden="true">
          <defs>
            <clipPath id={`terrain${id}`}><path d={area} /></clipPath>
            <pattern id={`hatch${id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" className="hatch" />
            </pattern>
          </defs>
          {h.is_day.map((d, i) => d ? null : <rect key={i} x={i * STEP} y={TOP - 14} width={STEP + 0.5} height={BASE - TOP + 14} fill={`url(#hatch${id})`} />)}
          {bands.map((b, i) => <rect key={i} x={b.from * STEP} y={TOP - 14} width={(b.to - b.from + 1) * STEP} height={BASE - TOP + 14} className={`alert-area ${b.level}`} />)}
          {levels.map((v) => <line key={v} x1="0" x2={W} y1={y(v)} y2={y(v)} className="grid" />)}
          <path d={area} className="land" />
          <g clipPath={`url(#terrain${id})`}>
            {Array.from({ length: 12 }, (_, k) => <path key={k} d={ridge} transform={`translate(0 ${(k + 1) * 14})`} className="contour" />)}
          </g>
          {/* La columna elegida, de la temperatura a la hora, y una guía entre horas */}
          <rect x={sel * STEP} y={TOP - 14} width={STEP} height={HEIGHT - TOP + 14} className="column" />
          {h.time.map((time, i) => i > 0 && <line key={time} x1={i * STEP} x2={i * STEP} y1={TOP - 14} y2={HEIGHT} className="hourline" />)}
          <path d={ridge} className="ridge" />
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
                <g className="skyicon" transform={`translate(${x(i) - 11} ${BASE + 3})`}>
                  <title>{sky(h.weather_code[i], lang).label}</title>
                  <Icon name={icons[i]} size={22} />
                </g>
                {h.relative_humidity_2m[i] != null && <text x={x(i)} y={HUMTOP + 14} className="hum">{h.relative_humidity_2m[i]}%</text>}
                {h.precipitation_probability[i] != null && <text x={x(i)} y={PROBTOP + 15} className={h.precipitation_probability[i] > 0 ? 'prob' : 'prob none'}>{h.precipitation_probability[i]}%</text>}
                {rain > 0 && <rect x={x(i) - 8} y={RAINTOP + 1} width="16" height={Math.max(2, rh)} className="drop" />}
                {rain > 0 && <text x={x(i)} y={RAINTOP + rh + 14} className="mm">{num(rain, lang, 1)}</text>}
                <text x={x(i)} y={y(h.temperature_2m[i]) - 10} className="temp">{num(h.temperature_2m[i], lang)}°</text>
                  <path d="M0 -8 L0 8 M-4 3 L0 8 L4 3" className="arrow" transform={`translate(${x(i)} ${WINDTOP + 14}) rotate(${h.wind_direction_10m[i]})`} />
                  <text x={x(i)} y={WINDTOP + 36} className="mm">{num(h.wind_speed_10m[i], lang)}</text>
                  <text x={x(i)} y={HEIGHT - 4} className={`hour${i === sel ? ' on' : ''}${i === 0 ? ' now' : ''}`}>{i === 0 ? t.now : `${time.slice(11, 13)}h`}</text>
              </g>
            );
          })}
          {bands.map((b, i) => {
            const w = (b.to - b.from + 1) * STEP;
            const room = Math.floor((w - 22) / 6.7); // caracteres que caben
            const text = b.kind.length > room ? (room > 3 ? `${b.kind.slice(0, room - 1)}…` : '') : b.kind;
            return (
              <g key={i} className={`alert-band ${b.level}`} onClick={explain}>
                <title>{b.title}</title>
                <rect x={b.from * STEP} y={22 + b.lane * LANE} width={w} height={LANE - 2} />
                <text x={b.from * STEP + 6} y={22 + b.lane * LANE + 12}>⚠ {text}</text>
              </g>
            );
          })}
          <circle cx={x(sel)} cy={y(h.temperature_2m[sel])} r="4.5" className="marker" />
          </svg>
        </div>
      </div>
      <ul className="legend">
        {legend.map(({ name, shown }) => <li key={name}>{shown.map((i) => <Icon key={i} name={i} size={18} />)} {sky(LEGEND[name], lang).label}</li>)}
      </ul>
    </div>
  );
}
