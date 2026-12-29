const { test, expect } = require('@playwright/test');

// Presupuestos para móvil con CPU 4x más lenta y red 4G. Si se superan, la web ha empeorado.
// (sin comprimir: el contenedor no comprime, lo hace Cloudflare. Incluye la tabla por horas para lectores)
const BUDGET = { kb: 200, requests: 25, lcp: 2500, cls: 0.1, blocking: 200 };

test.describe.configure({ mode: 'serial', retries: 0 });

for (const path of ['/', '/es/tiempo/barcelona-3128760']) {
  test(`rendimiento de ${path}`, async ({ page }, info) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const sizes = new Map();
    const urls = new Map();
    cdp.on('Network.requestWillBeSent', (e) => urls.set(e.requestId, e.request.url));
    cdp.on('Network.loadingFinished', (e) => sizes.set(e.requestId, e.encodedDataLength));
    await page.addInitScript(() => {
      window.m = { lcp: 0, cls: 0, blocking: 0 };
      const watch = (type, fn) => new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true });
      watch('largest-contentful-paint', (e) => { window.m.lcp = e.startTime; });
      watch('layout-shift', (e) => { if (!e.hadRecentInput) window.m.cls += e.value; });
      watch('longtask', (e) => { window.m.blocking += Math.max(0, e.duration - 50); });
    });
    await page.goto(path, { waitUntil: 'networkidle' });
    const m = await page.evaluate(() => ({ ...window.m, ttfb: performance.getEntriesByType('navigation')[0].responseStart }));
    const files = [...sizes].map(([id, size]) => [(urls.get(id) ?? '').replace(/^https?:\/\/[^/]+/, ''), size]).sort((a, b) => b[1] - a[1]);
    const kb = files.reduce((s, [, n]) => s + n, 0) / 1024;
    const report = [
      `${path}: ${kb.toFixed(0)} KB en ${files.length} peticiones · TTFB ${m.ttfb.toFixed(0)} ms · LCP ${m.lcp.toFixed(0)} ms · CLS ${m.cls.toFixed(3)} · bloqueo ${m.blocking.toFixed(0)} ms`,
      ...files.slice(0, 8).map(([u, n]) => `   ${(n / 1024).toFixed(1).padStart(6)} KB  ${u.slice(0, 90)}`),
    ].join('\n');
    console.log(report);
    await info.attach('perfil', { body: report, contentType: 'text/plain' });
    expect.soft(kb, 'KB transferidos').toBeLessThan(BUDGET.kb);
    expect.soft(files.length, 'peticiones').toBeLessThanOrEqual(BUDGET.requests);
    expect.soft(m.lcp, 'LCP (ms)').toBeLessThan(BUDGET.lcp);
    expect.soft(m.cls, 'CLS').toBeLessThan(BUDGET.cls);
    expect.soft(m.blocking, 'bloqueo del hilo (ms)').toBeLessThan(BUDGET.blocking);
  });
}
