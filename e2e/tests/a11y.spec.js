// Accesibilidad: comprobación automática (axe) y lo que oye quien no ve la pantalla
const { default: Axe } = require('@axe-core/playwright');
const { test, expect, open, BCN } = require('./fixtures');

const check = async (page, what) => {
  const { violations } = await new Axe({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  expect.soft(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`), what).toEqual([]);
};

for (const colorScheme of ['light', 'dark']) {
  test(`sin fallos de accesibilidad en modo ${colorScheme === 'light' ? 'claro' : 'oscuro'}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page, BCN);
    await page.locator('.profile').scrollIntoViewIfNeeded();
    await expect(page.locator('astro-island[ssr]:has(.profile)')).toHaveCount(0);
    await check(page, 'ciudad');
    if (await page.locator('.alert-chip').count()) {
      await page.locator('.alert-chip').click();
      await check(page, 'panel de avisos');
      await page.keyboard.press('Escape');
    }
    await page.locator('.search input').fill('Girona');
    await expect(page.locator('.search [role=option]').first()).toBeVisible();
    await check(page, 'buscador abierto');
  });
}

test('cada día se lee como una frase completa', async ({ page }) => {
  await open(page, BCN);
  const days = page.locator('ol.week li > p.sr-only');
  await expect(days).toHaveCount(7);
  for (const text of await days.allTextContents()) expect(text).toMatch(/mínima -?\d+(,\d)? grados, máxima -?\d+(,\d)?\..*(sin lluvia|milímetros de lluvia).*viento del? \S+ hasta \d+ kilómetros/);
});

test('las 48 horas están en una tabla con encabezados', async ({ page }) => {
  await open(page, BCN);
  const table = page.getByRole('table', { name: 'Previsión hora por hora' });
  await expect(table.locator('tbody tr')).toHaveCount(48);
  await expect(table.getByRole('columnheader')).toHaveCount(8);
  await expect(table.locator('tbody tr').first()).toContainText(/grados.*km\/h/s);
});

test('la dirección del viento se dice con palabras', async ({ page }) => {
  await open(page, BCN);
  await expect(page.locator('.summary')).toContainText(/viento del? (norte|noreste|este|sureste|sur|suroeste|oeste|noroeste) a/);
  await expect(page.locator('.now dd .sr-only')).toContainText(/^del? /);
});

test('el buscador anuncia cuántos resultados hay', async ({ page }) => {
  await open(page, BCN);
  await page.locator('.search input').fill('Paris');
  await expect(page.locator('.search p.sr-only')).toHaveText(/\d+ resultados?/);
});

test('nunca se escribe "-0": bajo cero se ve el decimal', async ({ page }) => {
  await open(page, BCN);
  expect(await page.locator('main').textContent()).not.toMatch(/(^|[^\d])-0(?![.,]\d*[1-9])(\s*°|\s+grados)/);
  if (process.env.FAKE) await expect(page.locator('.now dd').first()).toHaveText('-0,4 °C');
});
