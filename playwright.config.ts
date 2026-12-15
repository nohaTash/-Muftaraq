import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

/**
 * End-to-end tests run in the Microsoft Edge already installed on Windows
 * (channel: 'msedge'), so no extra browser download is needed.
 */
export default defineConfig({
  testDir: './tests/e2e',
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173', channel: process.env.MUFTARAQ_BROWSER_CHANNEL ?? 'msedge', locale: 'ar-SA',
    storageState: {
      cookies: [],
      origins: [5173, 5174, 5175].map((port) => ({
        origin: `http://127.0.0.1:${port}`,
        localStorage: [{ name: 'muftaraq:preferences', value: JSON.stringify({ version: 1, state: { listeningHistory: true } }) }],
      })),
    },
  },
  projects: [
    { name: 'mobile-360', testMatch: /(?:foundation|home|content-details|branching|real-audio-review)\.spec\.ts$/, use: { viewport: { width: 360, height: 780 } } },
    { name: 'tablet-768', testMatch: /branching-v2\.spec\.ts$/, use: { viewport: { width: 768, height: 850 } } },
    { name: 'desktop-1280', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    { command: 'node node_modules/vite/bin/vite.js', url: 'http://127.0.0.1:5173', reuseExistingServer: true, env: { MUFTARAQ_E2E: '1' } },
    { command: 'node node_modules/vite/bin/vite.js --mode real-audio-review', url: 'http://127.0.0.1:5174', reuseExistingServer: true, env: { MUFTARAQ_E2E: '1' } },
    ...(existsSync('public/video/ingested/FNJAN-KAYF-TAFHAM-NAFSAK.mp4')
      ? [{ command: 'node node_modules/vite/bin/vite.js --mode local-media-review', url: 'http://127.0.0.1:5175', reuseExistingServer: true, env: { MUFTARAQ_E2E: '1' } }] : []),
  ],
})
