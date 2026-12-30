const { test, expect, open, BCN } = require('./fixtures');

const CITIES = [['ca', 'Sensació', BCN.replace('/es/tiempo/', '/ca/temps/')], ['es', 'Sensación', BCN], ['en', 'Feels like', '/en/weather/barcelona-3128760']];

for (const [lang, feels, path] of CITIES) {
  test(`página de ciudad en ${lang}: completa y sin huecos`, async ({ page }) => {
    expect((await open(page, path)).status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('.now dt').first()).toHaveText(feels);
    await expect(page.locator('h1')).toHaveText('Barcelona');
    await expect(page.locator('ol.week li')).toHaveCount(7);
    await expect(page.locator('footer time')).toBeVisible();
    await page.locator('.profile').scrollIntoViewIfNeeded();
    await expect(page.locator('.profile [role=slider]')).toHaveAttribute('aria-valuemax', '47');
    expect(await page.locator('main').innerText()).not.toMatch(/\b(NaN|undefined|null|Invalid Date)\b/);
  });
}

test('no hay desplazamiento horizontal, ni a 320 px', async ({ page }) => {
  for (const width of [page.viewportSize().width, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await open(page, BCN);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `ancho ${width}`).toBeLessThanOrEqual(0);
  }
});

test('el perfil de 48 h se maneja con el teclado', async ({ page }) => {
  await open(page, BCN);
  const slider = page.locator('.profile [role=slider]');
  await slider.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island[ssr]:has(.profile)')).toHaveCount(0);
  await slider.press('End');
  await expect(slider).toHaveAttribute('aria-valuenow', '47');
});

test('cambiar de idioma mantiene la ciudad', async ({ page }) => {
  await open(page, BCN);
  await page.locator('nav.lang a[hreflang=en]').click();
  await expect(page).toHaveURL(/\/en\/weather\/barcelona-3128760$/);
});

for (const [locale, lang] of [['ca-ES', 'ca'], ['es-AR', 'es'], ['en-US', 'en'], ['fr-FR', 'en']]) {
  test.describe(`navegador en ${locale}`, () => {
    test.use({ locale });
    test(`la portada sale en ${lang}`, async ({ page }) => {
      await open(page, '/');
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
    });
  });
}

test('favoritas: guardar, navegar, persistir y quitar', async ({ page }) => {
  await open(page, BCN);
  const star = page.locator('button.star');
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await open(page, '/es/tiempo/girona-3121456');
  const chip = page.locator('nav.favs a', { hasText: 'Barcelona' });
  await chip.click();
  await expect(page).toHaveURL(/barcelona-3128760$/);
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await star.click();
  await expect(page.locator('nav.favs')).toHaveCount(0);
});

test('favorita de una consulta por coordenadas', async ({ page }) => {
  await open(page, '/?lat=41.49&lon=2.14&lang=es');
  await page.locator('button.star').click();
  await open(page, BCN);
  await page.locator('nav.favs a').click();
  await expect(page.locator('h1')).toContainText('41.49, 2.14');
  await expect(page.locator('button.star')).toHaveAttribute('aria-pressed', 'true');
});

test('máximo de 12 favoritas', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('calima-favorites', JSON.stringify(Array.from({ length: 12 }, (_, i) => ({ id: i + 1, lat: 0, lon: 0, name: `C${i}` })))));
  await open(page, BCN);
  await page.locator('button.star').click();
  await expect(page.locator('.star-note')).toHaveText('Máximo 12 favoritas');
  await expect(page.locator('nav.favs a')).toHaveCount(12);
});

test('un almacenamiento corrupto no rompe la página', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('calima-favorites', '{no es json'));
  await open(page, BCN);
  await expect(page.locator('button.star')).toHaveAttribute('aria-pressed', 'false');
});

test('mi ubicación lleva a la previsión de esas coordenadas', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 41.49123, longitude: 2.14321 });
  await page.route('**/api.bigdatacloud.net/**', (r) => r.fulfill({ json: { city: 'Cerdanyola', countryCode: 'ES' }, headers: { 'access-control-allow-origin': '*' } }));
  await open(page, BCN);
  await page.locator('.search button').click();
  await expect(page).toHaveURL(/\/es\/here\?lat=41\.49&lon=2\.14/);
  await expect(page.locator('h1')).toHaveText('Cerdanyola');
});

test('ubicación denegada: mensaje claro', async ({ page }) => {
  await page.addInitScript(() => { navigator.geolocation.getCurrentPosition = (ok, ko) => ko({ code: 1 }); });
  await open(page, BCN);
  await page.locator('.search button').click();
  await expect(page.locator('.search .status')).toHaveText('No se ha podido obtener tu ubicación.');
});

test('compartir usa la hoja nativa con la URL canónica', async ({ page }) => {
  await page.addInitScript(() => { navigator.share = async (d) => { window.shared = d; }; });
  await open(page, BCN);
  await page.locator('.share button').scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island[ssr]:has(.share)')).toHaveCount(0);
  await page.locator('.share button').click();
  expect((await page.evaluate(() => window.shared)).url).toMatch(/\/es\/tiempo\/barcelona-3128760$/);
  // Solo el nombre de la ciudad y el enlace, sin resumen del pronóstico
  expect((await page.evaluate(() => window.shared)).text).toBe('Barcelona');
});

test('el nombre que llega por la URL se escapa', async ({ page }) => {
  await open(page, `/?lat=1&lon=1&lang=es&n=${encodeURIComponent('</script><img src=x onerror=window.x=1>')}`);
  await expect(page.locator('h1')).toContainText('<img');
  expect(await page.evaluate(() => window.x)).toBeUndefined();
});

test('en iPhone, instalar explica cómo hacerlo', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone', 'solo iPhone');
  await open(page, BCN);
  await page.locator('.install button').click();
  await expect(page.locator('.install span')).toContainText('Añadir a pantalla de inicio');
});

test('el perfil rotula las 48 horas y marca la columna elegida', async ({ page }) => {
  await open(page, BCN);
  await page.locator('.profile').scrollIntoViewIfNeeded();
  await expect(page.locator('.profile .hour')).toHaveCount(48);
  await expect(page.locator('.profile .prob')).toHaveCount(48);
  await expect(page.locator('ol.week small')).toHaveCount(7);
  await expect(page.locator('.profile .skyicon')).toHaveCount(48);
  await expect(page.locator('.profile .legend li').first()).toBeVisible();
  await expect(page.locator('astro-island[ssr]:has(.profile)')).toHaveCount(0);
  await page.locator('.profile [role=slider]').press('ArrowRight');
  await expect(page.locator('.profile .column')).toHaveAttribute('x', '32');
  await expect(page.locator('.profile .hour.on')).toHaveCount(1);
});

test('la primera columna del perfil es "Ahora" y coincide con la cabecera', async ({ page }) => {
  await open(page, BCN);
  await page.locator('.profile').scrollIntoViewIfNeeded();
  await expect(page.locator('.profile .hour').first()).toHaveText('Ahora');
  await expect(page.locator('.profile .readout strong')).toHaveText('Ahora');
  const big = await page.locator('.now .big').textContent();
  await expect(page.locator('.profile .temp').first()).toHaveText(big.replace('C', ''));
});
