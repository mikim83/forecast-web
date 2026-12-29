// Comportamiento como app instalada: recuerda la ciudad y se actualiza sola
const { test, expect, open, BCN } = require('./fixtures');

const GIRONA = '/es/tiempo/girona-3121456';
const mark = (page) => page.evaluate(() => { window.sinRecargar = true; });
const marked = (page) => page.evaluate(() => window.sinRecargar === true);

test('al volver a "/" se abre la última ciudad vista', async ({ page }) => {
  await open(page, BCN);
  await open(page, GIRONA);
  await page.goto('/');
  await expect(page).toHaveURL(new RegExp(`${GIRONA}$`));
});

test('recuerda también una consulta por coordenadas', async ({ page }) => {
  await open(page, '/?lat=41.49&lon=2.14&lang=es');
  await page.goto('/');
  await expect(page).toHaveURL(/lat=41\.49&lon=2\.14/);
});

test('el logo sigue llevando a la portada por ubicación', async ({ page }) => {
  await open(page, BCN);
  await page.locator('a.brand').click();
  await expect(page).toHaveURL(/\/\?lang=es$/);
});

test('un valor guardado que apunte fuera de la web se ignora', async ({ page }) => {
  for (const bad of ['//example.com/x', '/\\example.com', 'https://example.com', 'javascript:alert(1)']) {
    await page.goto('/?lang=es');
    await page.evaluate((v) => localStorage.setItem('calima-last', v), bad);
    await page.goto('/');
    await expect(page.locator('.brand')).toBeVisible();
    expect(new URL(page.url()).pathname, bad).toBe('/');
  }
});

test('se recarga al volver a la app pasados 10 minutos, no mientras se lee', async ({ page }) => {
  await page.clock.install();
  await open(page, BCN);
  await mark(page);
  await page.clock.fastForward('05:00');
  expect(await marked(page)).toBe(true);
  await page.clock.fastForward('30:00');
  expect(await marked(page), 'a la vista no se recarga').toBe(true);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(() => marked(page).catch(() => true)).toBe(false);
});

test('no se recarga mientras se está escribiendo en el buscador', async ({ page }) => {
  await page.clock.install();
  await open(page, BCN);
  await mark(page);
  await page.locator('.search input').focus();
  await page.clock.fastForward('20:00');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(await marked(page)).toBe(true);
});
