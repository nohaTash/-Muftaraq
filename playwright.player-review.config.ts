import { defineConfig } from '@playwright/test'

const origin = 'http://127.0.0.1:8791'

export default defineConfig({
  testDir: './tests/worker',
  testMatch: 'player-review.spec.ts',
  outputDir: 'test-results/player-review',
  reporter: 'list',
  workers: 1,
  retries: 0,
  use: {
    baseURL: origin, channel: process.env.MUFTARAQ_BROWSER_CHANNEL ?? 'msedge', locale: 'en-US', reducedMotion: 'reduce',
    storageState: { cookies: [], origins: [{ origin, localStorage: [{
      name: 'muftaraq:preferences', value: JSON.stringify({ version: 1, state: { locale: 'en', listeningHistory: true } }),
    }] }] },
  },
  webServer: {
    command: 'node node_modules/wrangler/bin/wrangler.js dev --config wrangler.player-review.local.jsonc --local --persist-to .wrangler/player-review',
    url: `${origin}/favicon.png`,
    reuseExistingServer: false,
  },
})
