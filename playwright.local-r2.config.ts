import { defineConfig } from '@playwright/test'
import { fixturePort } from './tests/local-r2/port'

const origin = `http://127.0.0.1:${fixturePort}`

export default defineConfig({
  testDir: 'tests/local-r2',
  testMatch: process.env.MUFTARAQ_VIDEO_FIXTURE === '1' ? 'video-*.spec.ts' : 'live-r2.spec.ts',
  outputDir: 'test-results/local-r2',
  reporter: 'list',
  workers: 1,
  retries: 0,
  use: { baseURL: origin, locale: 'en-US', channel: process.env.MUFTARAQ_BROWSER_CHANNEL ?? 'msedge' },
})
