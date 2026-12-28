import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import preact from '@astrojs/preact';

export default defineConfig({
  site: 'https://forecast.dob-world.com',
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  // Preact en modo compatible: mismo código React, una décima parte del JavaScript
  integrations: [preact({ compat: true })],
  build: { inlineStylesheets: 'always' },
  trailingSlash: 'ignore',
  vite: { ssr: { external: ['@resvg/resvg-js'] } },
});
