const { test, expect, open, BCN } = require('./fixtures');

const input = (page) => page.locator('.search input');
const results = (page) => page.locator('.search [role=option] a');
const press = (locator, isMobile) => (isMobile ? locator.tap() : locator.click());

test.beforeEach(async ({ page }) => { await open(page, BCN); });

// El fallo del iPhone: la lista se cerraba antes de que llegara el clic
test('tocar un resultado abre esa ciudad', async ({ page, isMobile }) => {
  await input(page).fill('Girona');
  await press(results(page).first(), isMobile);
  await expect(page).toHaveURL(/\/es\/tiempo\/girona-\d+$/);
  await expect(page.locator('h1')).toContainText('Girona');
});

test('tocar el nombre secundario (región) también navega', async ({ page, isMobile }) => {
  await input(page).fill('Girona');
  await press(results(page).first().locator('small'), isMobile);
  await expect(page).toHaveURL(/\/girona-\d+$/);
});

test('teclado: flechas y Enter', async ({ page }) => {
  await input(page).fill('Paris');
  await expect(results(page).nth(1)).toBeVisible();
  const second = await results(page).nth(1).getAttribute('href');
  await input(page).press('ArrowDown');
  await input(page).press('Enter');
  await expect(page).toHaveURL(new RegExp(`${second}$`));
});

test('Escape cierra la lista', async ({ page }) => {
  await input(page).fill('Lleida');
  await expect(results(page).first()).toBeVisible();
  await input(page).press('Escape');
  await expect(page.locator('.search [role=listbox]')).toHaveCount(0);
});

test('tocar fuera cierra la lista', async ({ page, isMobile }) => {
  await input(page).fill('Lleida');
  await expect(results(page).first()).toBeVisible();
  await press(page.locator('footer'), isMobile);
  await expect(page.locator('.search [role=listbox]')).toHaveCount(0);
});

test('al volver al buscador reaparecen los resultados', async ({ page, isMobile }) => {
  await input(page).fill('Lleida');
  await expect(results(page).first()).toBeVisible();
  await press(page.locator('footer'), isMobile);
  await press(input(page), isMobile);
  await expect(results(page).first()).toBeVisible();
});

test('sin resultados', async ({ page }) => {
  await input(page).fill('zzzzqqqxx');
  await expect(page.locator('.search li.empty')).toHaveText('Sin resultados');
});

test('si falla la geocodificación se avisa', async ({ page }) => {
  await page.route('**/geocoding-api.open-meteo.com/**', (r) => r.abort());
  await input(page).fill('Girona');
  await expect(page.locator('.search .status')).toHaveText('La búsqueda ha fallado.');
});

test('una respuesta de error de la geocodificación no se presenta como "sin resultados"', async ({ page }) => {
  await page.route('**/geocoding-api.open-meteo.com/**', (r) => r.fulfill({ status: 429, json: { error: true }, headers: { 'access-control-allow-origin': '*' } }));
  await input(page).fill('Girona');
  await expect(page.locator('.search .status')).toHaveText('La búsqueda ha fallado.');
});
