/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import ingested from './src/data/knowledge/catalog.json' with { type: 'json' }
import teamIdentities from './src/data/knowledge/team-review-identities.json' with { type: 'json' }
import { localR2Mode, localR2Plugin, localR2Port } from './local-r2/vite.ts'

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
  const localR2Review = command === 'serve' && isPreview !== true && mode === localR2Mode
  const teamReview = command === 'build' && mode === 'team-review'
  const localPlayerReview = command === 'build' && mode === 'local-player-review'
  const projected = teamReview || localPlayerReview
  const hostedAudio = new Set(teamIdentities.map(identity => identity.legacyPath.slice(1)))
  return {
    publicDir: command === 'build' ? false : 'public',
    ...(projected ? { build: { outDir: teamReview ? 'dist-team-review' : '.wrangler/player-review-dist' } } : {}),
    plugins: [react(), tailwindcss(), localR2Plugin(localR2Review), {
      name: 'approved-public-assets', apply: 'build',
      generateBundle() {
        for (const fileName of new Set(publicFiles.filter(file => !projected || !hostedAudio.has(file)))) {
          this.emitFile({ type: 'asset', fileName, source: readFileSync(new URL(`./public/${fileName}`, import.meta.url)) })
        }
        if (teamReview) this.emitFile({ type: 'asset', fileName: '_headers', source: '/*\n  Cache-Control: private, no-store\n' })
      },
    }],
    resolve: {
      alias: [
        ...(editorialReview ? [{
          find: /^@\/data\/seed\/catalog$/,
          replacement: fileURLToPath(new URL('./editorial/cc-wmeg-02/reviewCatalog.ts', import.meta.url)),
        }] : []),
        ...(projected ? [{
          find: /^@\/data\/seed\/catalog$/,
          replacement: fileURLToPath(new URL(localPlayerReview ? './tests/worker/player-review-catalog.ts' : './src/data/knowledge/teamReviewCatalog.ts', import.meta.url)),
        }] : []),
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
      ],
    },
    ...(editorialReview ? { cacheDir: 'node_modules/.vite-real-audio-review' } : {}),
    server: { port: localR2Review ? localR2Port : editorialReview ? 5174 : localMediaReview ? 5175 : 5173, host: '127.0.0.1', strictPort: true,
      ...(localR2Review ? { cors: false } : {}),
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.muftaraq-private/**',
        ...(localR2Review ? ['**/local-r2/**', '**/*.local.json', '**/public/video/**'] : [])] },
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
