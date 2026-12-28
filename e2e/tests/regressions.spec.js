// Fallos encontrados en la revisión de código: cada prueba los reproduce
const { test, expect, open, BCN } = require('./fixtures');

test('si no se puede guardar en localStorage la página no entra en bucle', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('calima-favorites', JSON.stringify([{ id: 3128760, lat: 41.39, lon: 2.16, name: 'Nombre antiguo' }]));
    Storage.prototype.setItem = () => { throw new DOMException('lleno', 'QuotaExceededError'); };
  });
  await open(page, BCN);
  await expect(page.locator('button.star')).toHaveAttribute('aria-pressed', 'true');
});

test('la estrella se actualiza si cambia en otra pestaña', async ({ page, context }) => {
  await open(page, BCN);
  const other = await context.newPage();
  await open(other, BCN);
  await other.locator('button.star').click();
  await expect(page.locator('button.star')).toHaveAttribute('aria-pressed', 'true');
});

test('borrar la búsqueda quita el aviso de error', async ({ page }) => {
  await page.route('**/geocoding-api.open-meteo.com/**', (r) => r.abort());
  await open(page, BCN);
  await page.locator('.search input').fill('Girona');
  await expect(page.locator('.search .status')).not.toBeEmpty();
  await page.locator('.search input').fill('');
  await expect(page.locator('.search .status')).toBeEmpty();
});

test('lat y lon vacíos no son el punto 0,0', async ({ page }) => {
  await page.goto('/es/here?lat=&lon=');
  expect(new URL(page.url()).pathname).toBe('/');
});

test('un nombre en blanco en la URL no deja el título vacío', async ({ page }) => {
  await open(page, '/?lat=41&lon=2&n=%20%20&lang=es');
  await expect(page.locator('h1')).toContainText('41.00, 2.00');
});

test('el id 0 no existe', async ({ request }) => {
  expect((await request.get('/api/forecast/0.json')).status()).toBe(404);
});
