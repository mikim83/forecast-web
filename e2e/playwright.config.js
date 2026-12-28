const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  workers: 2,
  retries: 1,
  timeout: 30000,
  reporter: [['list']],
  // Por defecto, contra el contenedor: atacar la web pública hace saltar el límite de Cloudflare (error 1015)
  use: { baseURL: process.env.BASE_URL || 'http://localhost:18430', locale: 'es-ES', serviceWorkers: 'block', trace: 'retain-on-failure' },
  webServer: process.env.BASE_URL ? undefined : { command: 'node proxy.js', port: 18430, reuseExistingServer: false },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 13'] } },
    { name: 'android', use: { ...devices['Pixel 7'] } },
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
    { name: 'safari-mac', use: { ...devices['Desktop Safari'] } },
    { name: 'servidor', testMatch: /(server|seo)\.spec\.js/ },
    { name: 'rendimiento', testMatch: /perf\.spec\.js/, use: { ...devices['Pixel 7'] } },
  ].map((p) => (p.testMatch ? p : { ...p, testIgnore: /(server|seo|perf)\.spec\.js/ })),
});
