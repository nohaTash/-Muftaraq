export interface MediaObject {
  key: string
  contentType: string
}

type RequestedRange = { start: bigint; end?: bigint } | { suffix: bigint }
type ByteSpan = { offset: number; length: number }
export interface MediaMetadata {
  size: number
  etag: string
  httpEtag: string
}
export type MediaBody = MediaMetadata & { body: ReadableStream<Uint8Array> }
export interface MediaBucket {
  head(key: string): Promise<MediaMetadata | null>
  get(key: string, options?: { range: ByteSpan; onlyIf: { etagMatches: string } }): Promise<MediaMetadata | MediaBody | null>
}
type MediaStream = (body: MediaBody['body'], length: number) => MediaBody['body']
declare const FixedLengthStream: new (length: number) => {
  readable: MediaBody['body']
  writable: WritableStream<Uint8Array>
}

const mediaPath = /^\/media(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*){3}$/
const legacyAudioPath = /^\/audio\/(?:cc|ingested)\/[A-Za-z0-9_-][A-Za-z0-9._-]*\.mp3$/
const privateHeaders = {
  'Cache-Control': 'private, no-store, no-transform',
  'Cross-Origin-Resource-Policy': 'same-origin',
}

function mediaError(request: Request, status: number, message: string, headers?: HeadersInit) {
  const responseHeaders = new Headers(headers)
  responseHeaders.set('Content-Type', 'text/plain; charset=utf-8')
  for (const [name, value] of Object.entries(privateHeaders)) responseHeaders.set(name, value)
  return new Response(request.method === 'HEAD' ? null : message, { status, headers: responseHeaders })
}

function parseRange(value: string | null): RequestedRange | undefined {
  const parts = /^bytes=(?:(\d+)-(\d*)|-(\d+))$/i.exec(value ?? '')
  if (!parts) return
  if (parts[3] !== undefined) return { suffix: BigInt(parts[3]) }
  const start = BigInt(parts[1])
  const end = parts[2] ? BigInt(parts[2]) : undefined
  if (end !== undefined && end < start) return
  return { start, end }
}

function byteSpan(range: RequestedRange, size: number): ByteSpan | undefined {
  // Compare before converting to numbers. R2 sizes are below Number.MAX_SAFE_INTEGER.
  const total = BigInt(size)
  const start = 'suffix' in range ? total - (range.suffix < total ? range.suffix : total) : range.start
  if (start >= total) return
  const end = 'end' in range && range.end !== undefined && range.end < total ? range.end + 1n : total
  return { offset: Number(start), length: Number(end - start) }
}

function mediaHeaders(object: MediaMetadata, contentType: string, length: number) {
  return new Headers({
    ...privateHeaders,
    'Content-Type': contentType,
    'Content-Length': String(length),
    'Accept-Ranges': 'bytes',
    ETag: object.httpEtag,
  })
}

function workerStream(body: MediaBody['body'], length: number) {
  // workerd derives the wire length from this stream and forwards backpressure and cancellation.
  const stream = new FixedLengthStream(length)
  void body.pipeTo(stream.writable).catch(() => {
    // The response stream also receives the abort if the read fails mid-transfer.
  })
  return stream.readable
}

function streamMedia(object: MediaBody, contentType: string, stream: MediaStream, span?: ByteSpan) {
  const length = span?.length ?? object.size
  const headers = mediaHeaders(object, contentType, length)
  if (span) headers.set('Content-Range', `bytes ${span.offset}-${span.offset + span.length - 1}/${object.size}`)

  return new Response(stream(object.body, length), { status: span ? 206 : 200, headers })
}

export async function serveMedia(request: Request, bucket: MediaBucket, allowlist: ReadonlyMap<string, MediaObject>, stream = workerStream) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return mediaError(request, 405, 'Method not allowed', { Allow: 'GET, HEAD' })
  }

  const pathname = new URL(request.url).pathname
  const media = mediaPath.test(pathname) || legacyAudioPath.test(pathname) ? allowlist.get(pathname) : undefined
  if (!media) return mediaError(request, 404, 'Not found')

  try {
    const range = request.method === 'GET' ? parseRange(request.headers.get('Range')) : undefined
    if (request.method === 'HEAD' || range) {
      const object = await bucket.head(media.key)
      if (!object) return mediaError(request, 404, 'Not found')
      if (!range) return new Response(null, { headers: mediaHeaders(object, media.contentType, object.size) })

      const ifRange = request.headers.get('If-Range')
      if (ifRange === null || ifRange === object.httpEtag && !ifRange.startsWith('W/')) {
        const span = byteSpan(range, object.size)
        if (!span) {
          const headers = mediaHeaders(object, media.contentType, 0)
          headers.set('Content-Range', `bytes */${object.size}`)
          return new Response(null, { status: 416, headers })
        }

        // Bind the ranged read to the metadata used to calculate the span.
        const partial = await bucket.get(media.key, { range: span, onlyIf: { etagMatches: object.etag } })
        if (!partial) return mediaError(request, 404, 'Not found')
        if ('body' in partial) return streamMedia(partial, media.contentType, stream, span)
      }
    }

    // Invalid ranges, unsupported validators, and replaced objects use the full representation.
    const object = await bucket.get(media.key)
    if (!object) return mediaError(request, 404, 'Not found')
    if (!('body' in object)) return mediaError(request, 503, 'Media unavailable')
    return streamMedia(object, media.contentType, stream)
  } catch {
    return mediaError(request, 503, 'Media unavailable')
  }
}
