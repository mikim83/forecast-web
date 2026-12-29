const base = require('@playwright/test');
const fake = require('../fake/apis');

/** Toda prueba falla si la página lanza una excepción o deja un error de hidratación. */
exports.test = base.test.extend({
  // Con FAKE=1 también el buscador usa la API simulada; las rutas de cada prueba tienen preferencia
  context: async ({ context }, use) => {
    if (process.env.FAKE) {
      await context.route('**/geocoding-api.open-meteo.com/**', (route) => {
        const { status, body } = fake.handle(route.request().url());
        return route.fulfill({ status, json: body, headers: { 'access-control-allow-origin': '*' } });
      });
    }
    await use(context);
  },
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && /hydrat|astro-island|Uncaught/i.test(m.text())) errors.push(m.text()); });
    await use(page);
    base.expect(errors, 'errores de JavaScript en la página').toEqual([]);
  },
});
exports.expect = base.expect;

/** Las islas de Preact hidratan tarde: se espera a que no quede ninguna pendiente. */
exports.open = async (page, url) => {
  const res = await page.goto(url);
  await base.expect(page.locator('astro-island[ssr][client="idle"], astro-island[ssr][client="load"]')).toHaveCount(0);
  return res;
};
exports.BCN = '/es/tiempo/barcelona-3128760';
