import { defineConfig } from '@playwright/test'

/**
 * End-to-end tests run in the Microsoft Edge already installed on Windows
 * (channel: 'msedge'), so no extra browser download is needed.
 */
export default defineConfig({
  testDir: './tests/e2e',
  reporter: 'list',
  use: { baseURL: 'http://localhost:5173', channel: 'msedge', locale: 'ar-SA' },
  projects: [
    { name: 'mobile-360', testMatch: /(?:foundation|home|content-details|branching)\.spec\.ts$/, use: { viewport: { width: 360, height: 780 } } },
    { name: 'desktop-1280', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true },
})
