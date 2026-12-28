const { test, expect } = require('@playwright/test');

const SITE = 'https://forecast.dob-world.com';
const PAGES = ['/', '/?lang=ca', '/?lang=en', '/ca/temps/barcelona-3128760', '/es/tiempo/barcelona-3128760', '/en/weather/barcelona-3128760', '/en/weather/new-york-5128581'];

/** Lee lo que ve un buscador: el HTML del servidor, sin ejecutar JavaScript de la página. */
async function head(browser, path) {
  const context = await browser.newContext({ javaScriptEnabled: false, locale: 'es-ES', baseURL: test.info().project.use.baseURL });
  const page = await context.newPage();
  const res = await page.goto(path);
  const data = await page.evaluate(() => {
    const attr = (s, a = 'content') => document.querySelector(s)?.getAttribute(a) ?? null;
    return {
      lang: document.documentElement.lang, title: document.title,
      description: attr('meta[name=description]'), robots: attr('meta[name=robots]'), viewport: attr('meta[name=viewport]'),
      canonical: attr('link[rel=canonical]', 'href'),
      alternates: Object.fromEntries([...document.querySelectorAll('link[rel=alternate][hreflang]')].map((l) => [l.hreflang, l.href])),
      og: Object.fromEntries(['title', 'description', 'url', 'image', 'locale'].map((k) => [k, attr(`meta[property="og:${k}"]`)])),
      jsonld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent),
      json: attr('link[type="application/json"]', 'href'),
      h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()),
      unnamed: [...document.querySelectorAll('a, button, input')].filter((e) => !(e.textContent.trim() || e.getAttribute('aria-label') || e.title)).length,
    };
  });
  await context.close();
  return { status: res.status(), ...data };
}

for (const path of PAGES) {
  test(`SEO de ${path}`, async ({ browser }) => {
    const h = await head(browser, path);
    expect(h.status).toBe(200);
    expect.soft(h.title.length, `título: ${h.title}`).toBeGreaterThan(20);
    expect.soft(h.title.length, `título: ${h.title}`).toBeLessThanOrEqual(65);
    expect.soft(h.description.length, `descripción: ${h.description}`).toBeGreaterThan(60);
    expect.soft(h.description.length, `descripción: ${h.description}`).toBeLessThanOrEqual(170);
    expect.soft(h.robots, 'indexable').toBeNull();
    expect.soft(h.viewport).toContain('width=device-width');
    expect.soft(h.h1, 'un solo h1').toHaveLength(1);
    expect.soft(h.unnamed, 'enlaces o botones sin nombre').toBe(0);
    expect.soft(h.canonical, 'canónica').toBe(SITE + path);
    expect.soft(h.og.url).toBe(h.canonical);
    expect.soft(h.og.image).toContain(`${SITE}/og/${h.lang}/`);
    expect.soft(Object.keys(h.alternates).sort()).toEqual(['ca', 'en', 'es', 'x-default']);
    // La propia página figura entre sus alternativas (hreflang recíproco)
    if (path !== '/') expect.soft(h.alternates[h.lang]).toBe(h.canonical);
    for (const block of h.jsonld) expect.soft(JSON.parse(block)['@context']).toBe('https://schema.org');
    expect.soft(h.jsonld.length).toBeGreaterThan(0);
    if (h.json) expect.soft(h.json).toContain(`lang=${h.lang}`);
  });
}

test('las consultas y los errores no se indexan', async ({ browser }) => {
  for (const path of ['/?lat=41&lon=2', '/es/here?lat=41&lon=2', '/es/tiempo/nada-999999999']) {
    expect.soft((await head(browser, path)).robots, path).toContain('noindex');
  }
});

test('sitemap y robots.txt', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(urls.length).toBeGreaterThan(100);
  expect(new Set(urls).size, 'sin duplicados').toBe(urls.length);
  expect(xml).toContain('hreflang="x-default"');
  // Muestra repartida: ninguna URL del sitemap debe redirigir ni fallar
  for (const url of urls.filter((_, i) => i % Math.ceil(urls.length / 12) === 1)) {
    expect.soft((await request.get(url.replace(SITE, ''), { maxRedirects: 0 })).status(), url).toBe(200);
  }
  expect(await (await request.get('/robots.txt')).text()).toContain(`Sitemap: ${SITE}/sitemap.xml`);
});
