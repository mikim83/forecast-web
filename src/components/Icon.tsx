/** Símbolos de línea propios, al estilo de la leyenda de un mapa. */
const cloud = 'M7 18h10a3.5 3.5 0 0 0 .4-6.98A5.5 5.5 0 0 0 6.8 12.1 3 3 0 0 0 7 18Z';
const P: Record<string, string> = {
  clear: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  night: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
  partly: 'M8 5.5a3 3 0 0 1 5 2M8 2v1.5M3 7h1.5M4.5 3.5l1 1M9 20h9a3 3 0 0 0 .3-5.98A4.5 4.5 0 0 0 9.7 14.5 2.8 2.8 0 0 0 9 20Z',
  'partly-night': 'M11 8A4.5 4.5 0 0 1 6 2.500a4.500 4.500 0 1 0 1.500 8.800M9 20h9a3 3 0 0 0 .3-5.98A4.5 4.5 0 0 0 9.7 14.5 2.8 2.8 0 0 0 9 20Z',
  cloud,
  fog: 'M3 8h15M6 12h15M3 16h13M8 20h11',
  drizzle: 'M7 14h10a3.5 3.5 0 0 0 .4-6.98A5.5 5.5 0 0 0 6.8 8.1 3 3 0 0 0 7 14ZM9 18v1M13 18v1M17 18v1',
  rain: 'M7 14h10a3.5 3.5 0 0 0 .4-6.98A5.5 5.5 0 0 0 6.8 8.1 3 3 0 0 0 7 14ZM9 17l-1.5 4M13 17l-1.5 4M17 17l-1.5 4',
  snow: 'M7 14h10a3.5 3.5 0 0 0 .4-6.98A5.5 5.5 0 0 0 6.8 8.1 3 3 0 0 0 7 14ZM8 18h.01M12 21h.01M16 18h.01M12 17h.01',
  storm: 'M7 14h10a3.5 3.5 0 0 0 .4-6.98A5.5 5.5 0 0 0 6.8 8.1 3 3 0 0 0 7 14ZM13 15l-3 4h4l-3 4',
};
export default function Icon({ name, label, size = 24 }: { name: string; label?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="round" strokeLinejoin="round" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={P[name] ?? P.cloud} />
    </svg>
  );
}
