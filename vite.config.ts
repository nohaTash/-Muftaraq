/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import ingested from './src/data/knowledge/catalog.json' with { type: 'json' }

const publicFiles = [
  'favicon.png', 'knowledge/index.json', 'audio/cc/ATTRIBUTION.md', 'audio/ingested/ATTRIBUTION.md',
  'audio/cc/wikimedia-egypt-podcast-ep02.mp3',
  ...(ingested as Array<{ rights?: string; audio: { url: string } }>).filter((entry) => entry.rights !== 'unconfirmed')
    .map((entry) => entry.audio.url)
    .filter((url) => /^\/audio\/ingested\/[A-Z0-9-]+\.mp3$/.test(url))
    .map((url) => url.slice(1)),
]

export default defineConfig(({ command, mode, isPreview }) => {
  // Only the explicit local review server substitutes the catalog. Its own origin isolates listening records.
  const editorialReview = command === 'serve' && isPreview !== true && mode === 'real-audio-review'
  const localMediaReview = command === 'serve' && isPreview !== true && mode === 'local-media-review'
  return {
    publicDir: command === 'build' ? false : 'public',
    plugins: [react(), tailwindcss(), {
      name: 'approved-public-assets', apply: 'build',
      generateBundle() {
        for (const fileName of new Set(publicFiles)) {
          this.emitFile({ type: 'asset', fileName, source: readFileSync(new URL(`./public/${fileName}`, import.meta.url)) })
        }
      },
    }],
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
    server: { port: editorialReview ? 5174 : localMediaReview ? 5175 : 5173, host: '127.0.0.1', strictPort: true,
      hmr: process.env.MUFTARAQ_E2E ? false : undefined },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./tests/unit/setup.ts'],
      include: ['tests/unit/**/*.test.{ts,tsx}'],
      css: false,
    },
  }
})
