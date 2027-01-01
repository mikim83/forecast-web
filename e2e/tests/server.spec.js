const { test, expect } = require('@playwright/test');

// Directo al contenedor (sin Cloudflare ni nginx) para poder simular las cabeceras de ubicación
const ORIGIN = process.env.ORIGIN || 'http://172.17.0.1:8430';
const get = (request, path, headers) => request.get(ORIGIN + path, { headers, maxRedirects: 0 });

test('códigos de estado', async ({ request }) => {
  const cases = {
    '/es/tiempo/barcelona-3128760': 200, '/es/tiempo/otro-nombre-3128760': 301, '/es/weather/barcelona-3128760': 404,
    '/fr/meteo/paris-2988507': 404, '/es/tiempo/nada-999999999': 404, '/es/tiempo/sin-id': 404,
    '/?lat=41&lon=2': 200, '/?coords=41.39,2.16': 200, '/?lat=999&lon=2': 404, '/?coords=abc': 404, '/?lat=41': 404,
    '/?zip=28013&country=ES': 200, '/?zip=10001&country=US': 200, '/?zip=%3Cscript%3E': 404,
    '/api/forecast/3128760.json': 200, '/api/forecast/abc.json': 400, '/es/here?lat=abc&lon=1': 302, '/es/here': 302,
    '/constructor/here?lat=1&lon=1': 404, '/__proto__/here?lat=1&lon=1': 404,
  };
  for (const [path, status] of Object.entries(cases)) expect.soft((await get(request, path)).status(), path).toBe(status);
});

test('?format=json y md', async ({ request }) => {
  const json = await (await get(request, '/?lat=41.39&lon=2.16&format=json')).json();
  expect(json.daily.time).toHaveLength(7);
  expect(json.hourly.time).toHaveLength(48);
  const md = await get(request, '/es/tiempo/barcelona-3128760.md');
  expect(md.headers()['content-type']).toContain('text/markdown');
  expect(await md.text()).not.toMatch(/\b(NaN|undefined|null)\b/);
});

test('ciudades de España: máximas y mínimas de AEMET, y la curva coincide', async ({ request }) => {
  const f = await (await get(request, '/api/forecast/3109402.json?lang=es')).json();
  expect(f.official).toBe('AEMET');
  expect(f.attribution).toContain('AEMET');
  if (!process.env.FAKE) return;
  expect(f.daily.temperature_2m_max).toEqual(Array(7).fill(21));
  expect(f.daily.temperature_2m_min).toEqual(Array(7).fill(3));
  // El primer día completo de la curva llega justo a esos extremos
  const tomorrow = f.daily.time[1];
  const temps = f.hourly.temperature_2m.filter((_, i) => f.hourly.time[i].startsWith(tomorrow));
  expect([Math.min(...temps), Math.max(...temps)]).toEqual([3, 21]);
  expect(await (await get(request, '/es/tiempo/x-3109402.md')).text()).toContain('AEMET');
});

test('ubicación del visitante por cabeceras de Cloudflare', async ({ request }) => {
  const res = await get(request, '/', { 'cf-iplatitude': '40.4165', 'cf-iplongitude': '-3.7026', 'cf-ipcity': 'Madrid', 'cf-ipcountry': 'ES', 'accept-language': 'es' });
  expect(await res.text()).toContain('estás cerca de Madrid');
  expect(res.headers()['cache-control']).toContain('no-store');
  expect((await get(request, '/', { 'accept-language': 'es' })).status()).toBe(200);
});

test('país con modelo verificado: se indica y no deja huecos', async ({ request }) => {
  const data = await (await get(request, '/api/forecast/5128581.json')).json(); // Nueva York
  expect(data.model).toBeTruthy();
  for (const v of [...data.hourly.temperature_2m, ...data.hourly.wind_speed_10m, ...data.daily.temperature_2m_max]) expect(Number.isFinite(v)).toBe(true);
});

test('SEO, PWA y miniatura', async ({ request }) => {
  for (const [path, type] of [['/sitemap.xml', 'xml'], ['/robots.txt', 'text/plain'], ['/llms.txt', 'text/plain'], ['/manifest.webmanifest', 'manifest'], ['/sw.js', 'javascript'], ['/og/es/3128760.png', 'image/png'], ['/og/en/default.png', 'image/png']]) {
    const res = await get(request, path);
    expect.soft(res.status(), path).toBe(200);
    expect.soft(res.headers()['content-type'], path).toContain(type);
  }
});

test('ningún enlace apunta al dominio anterior', async ({ request }) => {
  for (const path of ['/es/tiempo/barcelona-3128760', '/sitemap.xml', '/robots.txt', '/llms.txt']) {
    const body = await (await get(request, path)).text();
    expect.soft(body, path).not.toContain('forecast.dob-world.com');
    expect.soft(body, path).toContain('calima.dob-world.com');
  }
});

// Gasta cientos de llamadas: solo con las APIs simuladas
test('un solo visitante no puede agotar el cupo de todos', async ({ request }) => {
  test.skip(!process.env.FAKE, 'solo con las APIs simuladas');
  test.setTimeout(120000);
  const ask = async (ip, lon) => (await get(request, `/?lat=10&lon=${lon.toFixed(2)}&format=json`, { 'cf-connecting-ip': ip })).status();
  const statuses = [];
  for (let i = 0; i < 305; i++) statuses.push(await ask('203.0.113.7', i / 100));
  expect(statuses.filter((s) => s === 200)).toHaveLength(300);
  expect(statuses.at(-1)).toBe(503);
  expect(await ask('203.0.113.8', 9.99), 'otro visitante sigue bien').toBe(200);
  expect(await ask('203.0.113.7', 0), 'lo ya guardado se sigue sirviendo').toBe(200);
});
