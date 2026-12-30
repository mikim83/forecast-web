/** Miniatura 1200x630 para compartir: se dibuja en SVG y se rasteriza con resvg. */
import { Resvg } from '@resvg/resvg-js';
import { createRequire } from 'node:module';
import { T, sky, fmt, num, type Lang } from './i18n';
import { region, type Place, type Forecast } from './weather';

const require = createRequire(import.meta.url);
const fontFiles = ['400Regular/SpaceGrotesk_400Regular.ttf', '700Bold/SpaceGrotesk_700Bold.ttf']
  .map((f) => require.resolve(`@expo-google-fonts/space-grotesk/${f}`));

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const INK = '#1e2d24', SOFT = '#55604d', HOT = '#a8461a';

function text(x: number, y: number, size: number, value: string, extra = '', fill = INK) {
  return `<text x="${x}" y="${y}" font-size="${size}" font-family="Space Grotesk" fill="${fill}" ${extra}>${esc(value)}</text>`;
}

/** Curvas de nivel a partir de la temperatura de las próximas 48 h. */
function terrain(temps: number[], top: number, height: number) {
  const lo = Math.min(...temps), span = Math.max(...temps) - lo || 1;
  const pts = temps.map((v, i) => `${(i / (temps.length - 1)) * 1200} ${(top + height - ((v - lo) / span) * height).toFixed(1)}`);
  const ridge = 'M' + pts.join(' L');
  const lines = Array.from({ length: 7 }, (_, k) => `<path d="${ridge}" transform="translate(0 ${(k + 1) * 20})" fill="none" stroke="#7d9a80" stroke-width="1.5"/>`).join('');
  return `<path d="${ridge} L1200 630 L0 630 Z" fill="#e3dcbc"/>${lines}<path d="${ridge}" fill="none" stroke="${HOT}" stroke-width="6"/>`;
}

function page(body: string) {
  const grid = Array.from({ length: 24 }, (_, i) => `<path d="M${i * 60} 0V630M0 ${i * 60}H1200" stroke="#d9ccae"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#f8f2e3"/>${grid}${body}<rect x="14" y="14" width="1172" height="602" fill="none" stroke="${INK}" stroke-width="3"/></svg>`;
  return new Resvg(svg, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Space Grotesk' } }).render().asPng();
}

export function cityCard(p: Place, f: Forecast, lang: Lang) {
  const c = f.current, d = f.daily;
  const days = [0, 1, 2, 3].map((i) => {
    const x = 640 + i * 135;
    return text(x, 232, 24, i === 0 ? T[lang].today : fmt(d.time[i], lang, { weekday: 'short' }), '', SOFT)
      + text(x, 278, 40, `${num(d.temperature_2m_max[i], lang)}°`, 'font-weight="700"')
      + text(x, 316, 28, `${num(d.temperature_2m_min[i], lang)}°`);
  }).join('');
  return page(
    terrain(f.hourly.temperature_2m, 390, 90)
    + text(60, 100, 66, clip(p.name, 30), 'font-weight="700"')
    + text(60, 142, 27, clip(region(p), 70))
    + text(60, 320, 180, `${num(c.temperature_2m, lang)}°`, 'font-weight="700" letter-spacing="-8"')
    + text(60, 368, 34, sky(c.weather_code, lang).label)
    + days
    + `<rect x="900" y="548" width="262" height="48" fill="#f8f2e3"/>`
    + text(1140, 582, 30, 'CALIMA', 'font-weight="700" letter-spacing="5" text-anchor="end"'));
}

export function defaultCard(lang: Lang) {
  const wave = Array.from({ length: 48 }, (_, i) => Math.sin(i / 5) * 4 + Math.sin(i / 2.3));
  return page(terrain(wave, 360, 120)
    + text(60, 160, 100, 'CALIMA', 'font-weight="700" letter-spacing="14"')
    + text(62, 230, 36, { ca: 'El temps de qualsevol ciutat del món', es: 'El tiempo de cualquier ciudad del mundo', en: 'The weather in any town on Earth' }[lang]));
}
