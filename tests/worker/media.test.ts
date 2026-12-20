import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { serveMedia } from '../../worker/media'

const path = '/media/fixture-content/v1/asset'
const allowlist = new Map([[path, { key: 'fixtures/asset.bin', contentType: 'application/octet-stream' }]])
const bytes = Uint8Array.from({ length: 16 }, (_, index) => index)
const etag = 'fixture-etag'

const request = (headers?: Record<string, string>, method = 'GET', pathname = path) =>
  new Request(`http://localhost${pathname}`, { method, headers })

function bucketFor(data = bytes) {
  const metadata = { size: data.length, etag, httpEtag: `"${etag}"` }
  const head = vi.fn(async (_key: string) => metadata)
  const get = vi.fn(async (_key: string, options?: R2GetOptions) => {
    const range = options?.range as { offset: number; length: number } | undefined
    const chunk = range ? data.slice(range.offset, range.offset + range.length) : data
    return { ...metadata, body: new Response(chunk).body }
  })
  return { head, get, bucket: { head, get } as unknown as Pick<R2Bucket, 'head' | 'get'> }
}

const contents = async (response: Response) => Array.from(new Uint8Array(await response.arrayBuffer()))

beforeEach(() => {
  // workerd tests cover wire length. Node's stream supplies backpressure and cancellation here.
  vi.stubGlobal('FixedLengthStream', class extends TransformStream {
    constructor(_length: number) {
      super()
    }
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('media responses', () => {
  it('resolves the allowlisted identity and sends the complete representation', async () => {
    const { bucket, get } = bucketFor()
    const response = await serveMedia(request(), bucket, allowlist)

    expect(get).toHaveBeenCalledWith('fixtures/asset.bin')
    expect(response.status).toBe(200)
    expect(Object.fromEntries(response.headers)).toEqual({
      'accept-ranges': 'bytes',
      'cache-control': 'private, no-store, no-transform',
      'content-length': '16',
      'content-type': 'application/octet-stream',
      'cross-origin-resource-policy': 'same-origin',
      etag: '"fixture-etag"',
    })
    expect(await contents(response)).toEqual([...bytes])
  })

  it('returns metadata without reading the body or honoring a HEAD range', async () => {
    const { bucket, get } = bucketFor()
    const response = await serveMedia(request({ Range: 'bytes=0-1' }, 'HEAD'), bucket, allowlist)

    expect(get).not.toHaveBeenCalled()
    expect(response.status).toBe(200)
    expect(response.body).toBeNull()
    expect(response.headers.get('Content-Length')).toBe('16')
    expect(response.headers.get('Content-Range')).toBeNull()
    expect(response.headers.get('ETag')).toBe('"fixture-etag"')
  })

  it.each(['/media', '/media/fixture-content/v1', '/media/unknown/v1/asset', `${path}/`, '/media/fixture-content/v1/%61sset',
    '/media/fixture-content/v1/%2Fasset', '/media/fixture-content/v1/%', '/media/fixture-content//asset'])('rejects %s before accessing R2', async (pathname) => {
    const { bucket, head, get } = bucketFor()
    const response = await serveMedia(request(undefined, 'GET', pathname), bucket, allowlist)

    expect(response.status).toBe(404)
    expect(response.headers.get('Content-Type')).toMatch(/^text\/plain/)
    expect(head).not.toHaveBeenCalled()
    expect(get).not.toHaveBeenCalled()
  })

  it('returns 405 and advertises GET and HEAD for a write request', async () => {
    const { bucket, get } = bucketFor()
    const response = await serveMedia(request(undefined, 'POST'), bucket, allowlist)

    expect(response.status).toBe(405)
    expect(response.headers.get('Allow')).toBe('GET, HEAD')
    expect(get).not.toHaveBeenCalled()
  })

  it('returns 404 for a missing mapped object with any supported request shape', async () => {
    const bucket = { head: async () => null, get: async () => null }
    for (const input of [request(), request(undefined, 'HEAD'), request({ Range: 'bytes=0-1' })]) {
      expect((await serveMedia(input, bucket, allowlist)).status).toBe(404)
    }
  })

  it('returns a generic response for storage failures', async () => {
    const { bucket, get } = bucketFor()
    get.mockRejectedValue(new Error('private object key and internal host'))
    const response = await serveMedia(request(), bucket, allowlist)

    expect(response.status).toBe(503)
    expect(response.headers.get('Cache-Control')).toBe('private, no-store, no-transform')
    expect(await response.text()).toBe('Media unavailable')
  })
})

describe('single byte ranges', () => {
  it.each([
    ['bytes=2-5', 2, 5], ['Bytes=13-', 13, 15], ['bytes=-3', 13, 15], ['bytes=15-99', 15, 15],
    ['bytes=-999999999999999999999999', 0, 15], ['bytes=12-999999999999999999999999', 12, 15],
  ] as const)('returns the exact bytes for %s', async (range, start, end) => {
    const { bucket } = bucketFor()
    const response = await serveMedia(request({ Range: range }), bucket, allowlist)

    expect(response.status).toBe(206)
    expect(response.headers.get('Content-Range')).toBe(`bytes ${start}-${end}/16`)
    expect(response.headers.get('Content-Length')).toBe(String(end - start + 1))
    expect(await contents(response)).toEqual([...bytes.slice(start, end + 1)])
  })

  it.each(['bytes=16-', 'bytes=999999999999999999999999-', 'bytes=-0'])('returns bodyless 416 for %s', async (range) => {
    const { bucket, get } = bucketFor()
    const response = await serveMedia(request({ Range: range }), bucket, allowlist)

    expect(response.status).toBe(416)
    expect(response.headers.get('Content-Range')).toBe('bytes */16')
    expect(response.headers.get('Content-Length')).toBe('0')
    expect(await contents(response)).toEqual([])
    expect(get).not.toHaveBeenCalled()
  })

  it('handles a zero-byte object without attempting a ranged read', async () => {
    const { bucket, get } = bucketFor(new Uint8Array())
    const response = await serveMedia(request({ Range: 'bytes=-1' }), bucket, allowlist)

    expect(response.status).toBe(416)
    expect(response.headers.get('Content-Range')).toBe('bytes */0')
    expect(get).not.toHaveBeenCalled()
    expect(await contents(await serveMedia(request(), bucket, allowlist))).toEqual([])
  })

  it.each(['items=0-2', 'bytes=-', 'bytes=4-2', 'bytes=0-2,7-9', 'bytes=0-x'])('falls back to a full response for %s', async (range) => {
    const { bucket } = bucketFor()
    const response = await serveMedia(request({ Range: range }), bucket, allowlist)

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Range')).toBeNull()
    expect(await contents(response)).toEqual([...bytes])
  })

  it('honors a matching strong If-Range ETag', async () => {
    const { bucket } = bucketFor()
    const response = await serveMedia(request({ Range: 'bytes=0-1', 'If-Range': '"fixture-etag"' }), bucket, allowlist)

    expect(response.status).toBe(206)
    expect(await contents(response)).toEqual([0, 1])
  })

  it.each(['"stale"', 'W/"fixture-etag"', 'Fri, 18 Dec 2026 12:00:00 GMT'])('ignores Range for If-Range %s', async (validator) => {
    const { bucket } = bucketFor()
    const response = await serveMedia(request({ Range: 'bytes=0-1', 'If-Range': validator }), bucket, allowlist)

    expect(response.status).toBe(200)
    expect(await contents(response)).toEqual([...bytes])
  })

  it('avoids returning stale range metadata after an object replacement', async () => {
    const before = { size: 16, etag, httpEtag: '"fixture-etag"' }
    const after = { size: 2, etag: 'replaced', httpEtag: '"replaced"' }
    const bucket = {
      head: async () => before,
      get: async (_key: string, options?: R2GetOptions) => options?.onlyIf ? after : { ...after, body: new Response('hi').body },
    } as unknown as Pick<R2Bucket, 'head' | 'get'>
    const response = await serveMedia(request({ Range: 'bytes=0-1', 'If-Range': '"fixture-etag"' }), bucket, allowlist)

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Range')).toBeNull()
    expect(response.headers.get('ETag')).toBe('"replaced"')
    expect(await response.text()).toBe('hi')
  })

  it('requests an exact short range past the 32-bit offset boundary', async () => {
    const offset = 2 ** 32 + 123
    const metadata = { size: offset + 100, etag, httpEtag: '"fixture-etag"' }
    const get = vi.fn(async () => ({ ...metadata, body: new Response('hi').body }))
    const bucket = { head: async () => metadata, get } as unknown as Pick<R2Bucket, 'head' | 'get'>
    const response = await serveMedia(request({ Range: `bytes=${offset}-${offset + 1}` }), bucket, allowlist)

    expect(get).toHaveBeenCalledWith('fixtures/asset.bin', expect.objectContaining({ range: { offset, length: 2 } }))
    expect(response.status).toBe(206)
    expect(response.headers.get('Content-Range')).toBe(`bytes ${offset}-${offset + 1}/${metadata.size}`)
    expect(await response.text()).toBe('hi')
  })
})

it('applies backpressure and propagates cancellation for a logical multi-GB object', async () => {
  const size = 2 ** 32 + 2000
  let pulls = 0
  const cancel = vi.fn()
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulls += 1
      controller.enqueue(new Uint8Array(64 * 1024))
    },
    cancel,
  })
  const metadata = { size, etag, httpEtag: '"fixture-etag"' }
  const bucket = {
    head: async () => metadata,
    get: async () => ({ ...metadata, body }),
  } as unknown as Pick<R2Bucket, 'head' | 'get'>
  const response = await serveMedia(request(), bucket, allowlist)
  const reader = response.body!.getReader()

  expect(response.headers.get('Content-Length')).toBe(String(size))
  expect((await reader.read()).value?.byteLength).toBe(64 * 1024)
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(pulls).toBeLessThanOrEqual(3)
  await reader.cancel('client disconnected')
  await vi.waitFor(() => expect(cancel).toHaveBeenCalledWith('client disconnected'))
})
