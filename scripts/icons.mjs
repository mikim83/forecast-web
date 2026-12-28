// Genera los iconos de la app a partir de favicon.svg. Ejecutar dentro del contenedor.
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';

const svg = readFileSync('public/favicon.svg', 'utf8');
const square = svg.replace(' rx="4"', ''); // iOS y Android recortan ellos las esquinas
const render = (src, size, name) => writeFileSync(`public/${name}`, new Resvg(src, { fitTo: { mode: 'width', value: size } }).render().asPng());
render(svg, 192, 'icon-192.png');
render(svg, 512, 'icon-512.png');
render(square, 512, 'icon-maskable.png');
render(square, 180, 'apple-touch-icon.png');
