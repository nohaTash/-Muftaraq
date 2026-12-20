import { defineConfig } from '@playwright/test'

const origin = 'http://127.0.0.1:8787'

export default defineConfig({
  testDir: './tests/worker',
  testMatch: 'media.spec.ts',
  outputDir: 'test-results/worker-media',
  reporter: 'list',
  workers: 1,
  retries: 0,
  use: { baseURL: origin, channel: process.env.MUFTARAQ_BROWSER_CHANNEL ?? 'msedge', locale: 'ar-SA' },
  webServer: [
    {
      command: 'node node_modules/wrangler/bin/wrangler.js dev --config wrangler.local.jsonc --local --persist-to .wrangler/media-test',
      url: `${origin}/favicon.png`,
      reuseExistingServer: false,
    },
    {
      command: 'node node_modules/wrangler/bin/wrangler.js dev --config wrangler.jsonc --local --ip 127.0.0.1 --port 8788',
      port: 8788,
      reuseExistingServer: false,
    },
  ],
})
