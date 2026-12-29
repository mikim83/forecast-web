// Los avisos reales cambian cada hora: solo se prueban con las APIs simuladas (FAKE=1, como en CI)
const { test, expect, open, BCN } = require('./fixtures');

test.skip(!process.env.FAKE, 'necesita las APIs simuladas');

test('aviso pequeño arriba y explicación al tocarlo', async ({ page }) => {
  await open(page, BCN);
  const chip = page.locator('.alert-chip');
  await expect(chip).toContainText('Aviso naranja · Viento');
  await expect(chip).toContainText('+1 más');
  const dialog = page.locator('dialog.alerts');
  await expect(dialog).toBeHidden();
  await chip.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('article')).toHaveCount(2);
  await expect(dialog).toContainText('Rachas máximas: 90 km/h');
  await expect(dialog).toContainText('Fuente: AEMET');
  await dialog.getByRole('button', { name: 'Cerrar' }).click();
  await expect(dialog).toBeHidden();
});

test('el texto del aviso se escapa', async ({ page }) => {
  await open(page, BCN);
  await page.locator('.alert-chip').click();
  await expect(page.locator('dialog.alerts')).toContainText('<script>');
  expect(await page.evaluate(() => window.x)).toBeUndefined();
});

test('franjas en el gráfico y marcas en los 7 días', async ({ page }) => {
  await open(page, BCN);
  await page.locator('.profile').scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island[ssr]:has(.profile)')).toHaveCount(0);
  await expect(page.locator('.alert-band')).toHaveCount(2);
  await page.locator('.alert-band').first().click();
  await expect(page.locator('dialog.alerts')).toBeVisible();
  await expect(page.locator('ol.week li.orange')).toHaveCount(2);
  await expect(page.locator('ol.week li').nth(1)).toContainText('Aviso amarillo · Lluvia');
});

test('en inglés y desde EE. UU.', async ({ page }) => {
  await open(page, '/en/weather/barcelona-3128760');
  await expect(page.locator('.alert-chip')).toContainText('Orange warning · Wind');
  await open(page, '/en/weather/new-york-5128581');
  await expect(page.locator('.alert-chip')).toContainText('Orange warning · Winter Storm Warning');
});

test('sin avisos vigentes, o sin cobertura, no se muestra nada', async ({ page }) => {
  for (const path of ['/es/tiempo/madrid-3117735', '/es/tiempo/paris-2988507']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.alert-chip, dialog.alerts, .alert-day'), path).toHaveCount(0);
  }
});

test('el aviso no desborda la pantalla', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, BCN);
  await page.locator('.alert-chip').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
