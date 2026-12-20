import { AwsClient } from 'aws4fetch'
import type { MediaBucket, MediaMetadata } from '../worker/media'

const bucket = 'muftaraq-media-dev'

export interface R2VideoMetadata extends MediaMetadata {
  contentType: 'video/mp4' | 'application/octet-stream'
}

export function readR2Settings(env: NodeJS.ProcessEnv) {
  const endpoint = env.MUFTARAQ_R2_ENDPOINT?.trim()
  const accessKeyId = env.MUFTARAQ_R2_ACCESS_KEY_ID?.trim()
  const secretAccessKey = env.MUFTARAQ_R2_SECRET_ACCESS_KEY?.trim()
  if (
    !endpoint || !/^https:\/\/[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com\/?$/i.test(endpoint) ||
    !accessKeyId || !/^[a-z0-9]{16,128}$/i.test(accessKeyId) ||
    !secretAccessKey || !/^[a-z0-9+/=]{32,128}$/i.test(secretAccessKey)
  ) return
  return { endpoint, accessKeyId, secretAccessKey }
}

function readLength(text: string | null) {
  const value = text && /^\d+$/.test(text) ? Number(text) : NaN
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error('Invalid object length')
  return value
}

function metadata(response: Response, size: number): R2VideoMetadata {
  const httpEtag = response.headers.get('etag')
  const encoding = response.headers.get('content-encoding')
  const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (!httpEtag || !/^"[a-z0-9-]+"$/i.test(httpEtag) || (encoding && encoding !== 'identity') ||
      (mime !== 'video/mp4' && mime !== 'application/octet-stream')) {
    throw new Error('Unexpected video representation')
  }
  return { size, httpEtag, etag: httpEtag.slice(1, -1), contentType: mime }
}

export function createS3Reader({ endpoint, accessKeyId, secretAccessKey }: NonNullable<ReturnType<typeof readR2Settings>>) {
  const signer = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' })
  async function request(key: string, method: 'HEAD' | 'GET', headers: Headers, signal?: AbortSignal) {
    const path = key.split('/').map(encodeURIComponent).join('/')
    const url = new URL(`/${bucket}/${path}`, endpoint)
    const timeout = new AbortController()
    const timer = setTimeout(() => timeout.abort(), 10_000)
    try {
      headers.set('Accept-Encoding', 'identity')
      const fallback = signal ? AbortSignal.any([signal, timeout.signal]) : timeout.signal
      const signed = await signer.sign(url, { method, headers, signal: fallback, redirect: 'error' })
      return await fetch(signed)
    } finally {
      clearTimeout(timer)
    }
  }

  async function inspect(key: string) {
    const response = await request(key, 'HEAD', new Headers())
    if (response.status === 404) return null
    if (response.status !== 200) throw new Error('Object unavailable')
    return metadata(response, readLength(response.headers.get('content-length')))
  }

  function forRequest(verified: ReadonlyMap<string, R2VideoMetadata>, signal: AbortSignal): MediaBucket {
    function pinned(key: string) {
      const object = verified.get(key)
      if (!object) throw new Error('Object was not verified')
      return object
    }
    return {
      async head(key) {
        const object = pinned(key)
        const response = await request(key, 'HEAD', new Headers({ 'If-Match': object.httpEtag }), signal)
        if (response.status === 404) return null
        if (response.status !== 200) throw new Error('Object unavailable')
        const checked = metadata(response, readLength(response.headers.get('content-length')))
        if (checked.httpEtag !== object.httpEtag || checked.size !== object.size || checked.contentType !== object.contentType) throw new Error('Object changed')
        return checked
      },
      async get(key, options) {
        const object = pinned(key)
        const headers = new Headers({ 'If-Match': object.httpEtag })
        const span = options?.range
        const end = span && span.offset + span.length - 1
        if (options && span) {
          if (options.onlyIf.etagMatches !== object.etag) throw new Error('Object changed')
          headers.set('Range', `bytes=${span.offset}-${end}`)
        }
        const response = await request(key, 'GET', headers, signal)
        if (response.status === 404) {
          await response.body?.cancel().catch(() => {})
          return null
        }
        try {
          if (response.status !== (span ? 206 : 200) || !response.body) throw new Error('Object unavailable')
          const length = readLength(response.headers.get('content-length'))
          const checked = metadata(response, object.size)
          if (
            checked.httpEtag !== object.httpEtag || checked.contentType !== object.contentType || length !== (span?.length ?? object.size) ||
            (span && response.headers.get('content-range') !== `bytes ${span.offset}-${end}/${object.size}`)
          ) throw new Error('Unexpected byte span')
          return { ...object, body: response.body }
        } catch (error) {
          await response.body?.cancel().catch(() => {})
          throw error
        }
      },
    }
  }
  return { inspect, forRequest }
}
