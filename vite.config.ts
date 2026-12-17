/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { research } from './server/research.ts'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ command, mode, isPreview }) => {
  // Only the explicit local review server substitutes the catalog. Its own origin isolates listening records.
  const editorialReview = command === 'serve' && isPreview !== true && mode === 'real-audio-review'
  return {
    // research(): the Studio's local research endpoint (/api/research); keys stay in .env on the server.
    plugins: [research(), react(), tailwindcss()],
    resolve: {
      alias: [
        ...(editorialReview ? [{
          find: /^@\/data\/seed\/catalog$/,
          replacement: fileURLToPath(new URL('./editorial/cc-wmeg-02/reviewCatalog.ts', import.meta.url)),
        }] : []),
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
      ],
    },
    ...(editorialReview ? { cacheDir: 'node_modules/.vite-real-audio-review' } : {}),
    server: { port: editorialReview ? 5174 : 5173, host: editorialReview ? '127.0.0.1' : undefined, strictPort: true },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./tests/unit/setup.ts'],
      include: ['tests/unit/**/*.test.{ts,tsx}'],
      css: false,
    },
  }
})
