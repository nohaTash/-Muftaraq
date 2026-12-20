import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import { defineConfig, type Plugin } from 'vite'
import appConfig from '../../vite.config.ts'
import { createS3Reader } from '../../local-r2/s3.ts'
import { localR2Plugin } from '../../local-r2/vite.ts'
import { fixturePort } from './port.ts'
import { authoredFixture, firstId, originId, secondId, videoScenario } from './video-scenario.ts'
import { knowledgeScenario } from './knowledge-scenario.ts'

const video = await readFile('tests/fixtures/synthetic-motion.mp4')
const available = firstId
const missing = secondId
const uncleared = originId
const scenario = process.env.MUFTARAQ_VIDEO_FIXTURE === '1'
const etag = '"fixture-r2"'
const sha256 = createHash('sha256').update(video).digest('hex')
const slowOffset = 13
const accessKeyId = 'SYNTHETICACCESSKEY'
const secretAccessKey = 'syntheticfixturesecret000000000000000000000000'
let cancelled = false
let reads = 0
let afterVerification = ''

const catalog = scenario ? videoScenario() : { entries: [authoredFixture(available, 'cleared'), authoredFixture(missing, 'cleared'),
  authoredFixture(uncleared, 'unconfirmed')], chapters: {}, sections: {} }
const objectPaths = new Set(catalog.entries.map((entry) => `/muftaraq-media-dev/video/${entry.contentId}.mp4`))

const s3 = createServer((request, response) => {
  if (!request.headers.authorization?.includes(`Credential=${accessKeyId}/`) ||
      !request.headers.authorization.includes('/auto/s3/aws4_request') || !request.headers['x-amz-date']) {
    response.writeHead(403).end('Synthetic upstream authorization failed')
    return
  }
  if (!scenario && request.url === `/muftaraq-media-dev/video/${missing}.mp4`) return response.writeHead(404).end()
  if (!objectPaths.has(request.url ?? '')) return response.writeHead(400).end()
  reads++
  if (afterVerification === 'missing') return response.writeHead(404).end('upstream object details')
  if (afterVerification === 'replaced') return response.writeHead(412).end('upstream object details')
  if (request.headers['if-match'] && request.headers['if-match'] !== etag) return response.writeHead(412).end()
  const range = /^bytes=(\d+)-(\d+)$/.exec(request.headers.range ?? '')
  const start = range ? Number(range[1]) : 0
  const end = range ? Number(range[2]) : video.length - 1
  response.writeHead(range ? 206 : 200, {
    'Content-Type': 'video/mp4', 'Content-Length': end - start + 1, ETag: etag,
    ...(range && { 'Content-Range': `bytes ${start}-${end}/${video.length}` }),
  })
  if (request.method === 'HEAD') return response.end()
  const bytes = video.subarray(start, end + 1)
  if (start !== slowOffset || bytes.length < 1000) return response.end(bytes)
  response.write(bytes.subarray(0, 1000))
  const timer = setTimeout(() => response.end(bytes.subarray(1000)), 5_000)
  response.on('close', () => {
    cancelled = !response.writableFinished
    clearTimeout(timer)
  })
})
s3.listen(0, '127.0.0.1')
await once(s3, 'listening')
const address = s3.address()
if (!address || typeof address === 'string') throw new Error('Synthetic S3 server did not start')

export default defineConfig(async env => {
  const config = await appConfig(env)
  const fixture = localR2Plugin(true, async () => ({
    catalog,
    ...(scenario && { delivery: knowledgeScenario(JSON.parse(await readFile('public/knowledge/index.json', 'utf8')), catalog) }),
    verification: {
      branchingApproved: new Map(catalog.entries.map(({ contentId, versionId }) => [contentId, versionId])),
      manifest: new Map(catalog.entries.map(({ contentId }) => [contentId, { file: `video/${contentId}.mp4`,
        contentId, bytes: video.length, durationMs: 18000, sha256, transcribedAudioSha256: sha256 }])),
      uploads: new Map(catalog.entries.map(({ contentId, versionId }) => [contentId, { key: `video/${contentId}.mp4`,
        contentId, versionId, mediaId: `MA-${contentId}`, bytes: video.length, sha256, httpEtag: etag,
        durationMs: 18000, width: 320, height: 180 }])),
    },
    reader: createS3Reader({ endpoint: `http://127.0.0.1:${address.port}`, accessKeyId, secretAccessKey }),
  }), fixturePort)
  const state: Plugin = {
    name: 'r2-fixture-state',
    configureServer(server) {
      server.httpServer?.once('close', () => s3.close())
      server.middlewares.use('/__r2-fixture-state', (request, response) => {
        if (request.method === 'POST') afterVerification = new URL(request.url ?? '/', 'http://127.0.0.1').searchParams.get('state') ?? ''
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ cancelled, reads }))
      })
    },
  }
  return {
    ...config,
    envDir: false as const,
    server: { ...config.server, port: fixturePort },
    plugins: [...config.plugins!.filter(plugin => !(plugin && 'name' in plugin && plugin.name === fixture.name)), fixture, state],
  }
})
