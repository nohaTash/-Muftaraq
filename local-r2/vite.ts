import type { IncomingMessage, ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream as NodeReadableStream } from 'node:stream/web'
import { parseEnv } from 'node:util'
import type { Plugin, ViteDevServer } from 'vite'
import { serveMedia, type MediaBucket } from '../worker/media.ts'
import type { AuthoredCatalog } from '../src/data/knowledge/ingestedCatalog'
import type { KnowledgeIndex } from '../src/types/knowledge'
import { loadAuthoredCatalog, prepareVideos } from './catalog.ts'
import { loadVideoDelivery, type VideoDelivery } from './delivery.ts'
import { mergeVideoKnowledge } from './knowledge.ts'
import { createS3Reader, readR2Settings } from './s3.ts'
import type { VideoVerification } from './verification.ts'

export const localR2Mode = 'local-r2-review'
export const localR2Port = 5176
const moduleName = 'virtual:muftaraq-r2-catalog'
const moduleId = `\0${moduleName}`
const knowledgePath = '/__muftaraq/knowledge'
const emptyCatalog: AuthoredCatalog = { entries: [], sections: {}, chapters: {} }
const unavailableBucket: MediaBucket = { head: async () => null, get: async () => null }
type Connection = {
  catalog: AuthoredCatalog
  reader?: ReturnType<typeof createS3Reader>
  delivery?: Pick<VideoDelivery, 'index' | 'knowledgeApproved'>
  verification?: VideoVerification
}

async function connect(server: ViteDevServer): Promise<Connection> {
  let file: NodeJS.Dict<string> = {}
  try {
    file = parseEnv(await readFile(join(server.config.root, '.env.r2.local'), 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      server.config.logger.warn('Local R2 settings could not be loaded.')
      return { catalog: emptyCatalog }
    }
  }
  const settings = readR2Settings({
    MUFTARAQ_R2_ENDPOINT: process.env.MUFTARAQ_R2_ENDPOINT ?? file.MUFTARAQ_R2_ENDPOINT,
    MUFTARAQ_R2_ACCESS_KEY_ID: process.env.MUFTARAQ_R2_ACCESS_KEY_ID ?? file.MUFTARAQ_R2_ACCESS_KEY_ID,
    MUFTARAQ_R2_SECRET_ACCESS_KEY: process.env.MUFTARAQ_R2_SECRET_ACCESS_KEY ?? file.MUFTARAQ_R2_SECRET_ACCESS_KEY,
  })
  if (!settings) server.config.logger.warn('Local R2 settings are missing or invalid. Remote videos are unavailable.')
  let catalog = emptyCatalog
  let delivery: VideoDelivery | undefined
  try {
    delivery = await loadVideoDelivery(server.config.root)
    catalog = delivery?.catalog ?? await loadAuthoredCatalog(server.config.root)
  } catch {
    server.config.logger.warn('Authored local video metadata could not be loaded.')
  }
  return { catalog, delivery, verification: delivery, reader: settings && createS3Reader(settings) }
}

function deny(request: IncomingMessage, response: ServerResponse) {
  response.writeHead(404, {
    'Cache-Control': 'private, no-store',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Type': 'text/plain; charset=utf-8',
  })
  response.end(request.method === 'HEAD' ? undefined : 'Not found')
}

export function localR2Plugin(enabled: boolean, open = connect, port = localR2Port): Plugin {
  const host = `127.0.0.1:${port}`
  const origin = `http://${host}`
  let projected = emptyCatalog
  return {
    name: 'muftaraq-local-r2',
    resolveId(id) { if (id === moduleName) return moduleId },
    load(id) { if (id === moduleId) return `export default ${JSON.stringify(projected)}` },
    async configureServer(server) {
      if (!enabled) return
      if (server.config.server.host !== '127.0.0.1' || server.config.server.port !== port || !server.config.server.strictPort) {
        throw new Error('Local R2 review requires its fixed loopback address.')
      }
      const { catalog, reader, delivery, verification } = await open(server)
      const { verified, allowlist, projected: ready, status } = await prepareVideos(catalog, reader?.inspect, verification)
      projected = ready
      for (const entry of status) server.config.logger.info(entry)
      let knowledge: string | undefined
      const approved = ready.entries.filter((entry) => delivery?.knowledgeApproved.get(entry.contentId) === entry.versionId)
      if (delivery && approved.length) {
        try {
          const baseline: KnowledgeIndex = JSON.parse(await readFile(join(server.config.root, 'public/knowledge/index.json'), 'utf8'))
          const { index, conflicts } = mergeVideoKnowledge(baseline, delivery.index, approved)
          const count = Object.values(conflicts).reduce((total, ids) => total + ids.length, 0)
          if (count) server.config.logger.info(`Local video knowledge retained public evidence or excluded ${count} conflicting records.`)
          knowledge = JSON.stringify(index)
        } catch {
          server.config.logger.warn('Approved video knowledge could not be projected. The public audio index remains available.')
        }
      }

      server.middlewares.use((request, response, next) => {
        if (request.socket.remoteAddress !== '127.0.0.1' || request.headers.host !== host) return deny(request, response)
        const rawPath = request.url?.split('?', 1)[0] ?? ''
        if (!rawPath.startsWith('/') || rawPath.startsWith('//') || rawPath.includes('\\')) return deny(request, response)
        let path: string
        try {
          path = decodeURIComponent(new URL(rawPath, origin).pathname)
        } catch {
          return deny(request, response)
        }
        if (/^\/video(?:\/|$)|(?:^|\/)\.(?:env|muftaraq-private)(?:\.|\/|$)|\.local\.json$/i.test(path)) return deny(request, response)
        const indexRequest = path === knowledgePath
        if (!indexRequest && path !== '/media' && !path.startsWith('/media/')) return next()
        const initiator = request.headers.origin
        const site = request.headers['sec-fetch-site']
        if (path !== rawPath || (initiator && initiator !== origin) || (site && site !== 'same-origin' && site !== 'none')) {
          return deny(request, response)
        }
        if (indexRequest) {
          if (!knowledge || request.method !== 'GET') return deny(request, response)
          response.writeHead(200, {
            'Cache-Control': 'private, no-store',
            'Cross-Origin-Resource-Policy': 'same-origin',
            'Content-Type': 'application/json; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
          })
          response.end(knowledge)
          return
        }
        const abort = new AbortController()
        response.once('close', () => {
          if (!response.writableFinished) abort.abort()
        })
        const headers = new Headers()
        if (request.headers.range) headers.set('Range', request.headers.range)
        if (typeof request.headers['if-range'] === 'string') headers.set('If-Range', request.headers['if-range'])
        const bucket = reader?.forRequest(verified, abort.signal) ?? unavailableBucket
        const method = request.method === 'HEAD' || request.method === 'GET' ? request.method : 'POST'
        void serveMedia(new Request(origin + rawPath, { method, headers, signal: abort.signal }),
          bucket, allowlist, body => body).then(async result => {
          if (response.destroyed) {
            await result.body?.cancel()
            return
          }
          response.writeHead(result.status, Object.fromEntries(result.headers))
          if (result.body) {
            const stream = result.body as unknown as NodeReadableStream<Uint8Array>
            await pipeline(Readable.fromWeb(stream), response, { signal: abort.signal })
          }
          else response.end()
        }).catch(() => {
          if (response.headersSent || response.destroyed) response.destroy()
          else deny(request, response)
        })
      })
    },
  }
}
