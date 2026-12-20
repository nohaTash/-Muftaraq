import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from 'jose'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const issuer = 'https://muftaraq-test.cloudflareaccess.com'
const audience = 'a'.repeat(64)
const hostname = 'preview.muftaraq.test'
const jwksUrl = `${issuer}/cdn-cgi/access/certs`
const mediaPath = '/media/fixture-content/v1/asset'
const allowlist = new Map([[mediaPath, { key: 'fixture.bin', contentType: 'application/octet-stream' }]])
const accessEnv = { ACCESS_ISSUER: issuer, ACCESS_AUDIENCE: audience }
const remoteFetch = vi.fn<typeof fetch>()
let first: Awaited<ReturnType<typeof makeKey>>
let rotated: Awaited<ReturnType<typeof makeKey>>

async function makeKey(kid: string) {
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const jwk = { ...await exportJWK(publicKey), kid, alg: 'RS256', use: 'sig' }
  return { kid, privateKey, jwk }
}

function claims(overrides: JWTPayload = {}) {
  const now = Math.floor(Date.now() / 1000)
  return { iss: issuer, aud: [audience], iat: now - 10, nbf: now - 10, exp: now + 120, sub: 'tester-id', type: 'app', ...overrides }
}

function token(overrides?: JWTPayload, key = first, kid = key.kid) {
  return new SignJWT(claims(overrides)).setProtectedHeader({ alg: 'RS256', kid }).sign(key.privateKey)
}

function mediaRequest(assertion?: string, method = 'GET', origin = `https://${hostname}`, pathname = mediaPath) {
  const headers = assertion ? { 'Cf-Access-Jwt-Assertion': assertion } : undefined
  return new Request(`${origin}${pathname}`, { method, headers })
}

function teamEnv() {
  const head = vi.fn(async () => ({ size: 16, etag: 'fixture', httpEtag: '"fixture"' }))
  const get = vi.fn(async () => null)
  const env = { ...accessEnv, TEAM_HOSTNAME: hostname, MEDIA_BUCKET: { head, get } as unknown as R2Bucket }
  return { env, head, get }
}

beforeAll(async () => {
  [first, rotated] = await Promise.all([makeKey('first'), makeKey('rotated')])
})

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers({ toFake: ['Date'] })
  remoteFetch.mockReset().mockImplementation(async () => Response.json({ keys: [first.jwk] }))
  vi.stubGlobal('fetch', remoteFetch)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Access assertions', () => {
  it('accepts a signed application JWT and reuses the trusted JWKS', async () => {
    const { verifyAccessAssertion } = await import('../../worker/access')
    const signed = await new SignJWT(claims({ nbf: undefined }))
      .setProtectedHeader({ alg: 'RS256', kid: first.kid, jku: 'https://untrusted.test/keys.json' })
      .sign(first.privateKey)

    expect(await verifyAccessAssertion(mediaRequest(signed), accessEnv)).toBe(true)
    expect(await verifyAccessAssertion(mediaRequest(await token()), accessEnv)).toBe(true)
    expect(remoteFetch).toHaveBeenCalledTimes(1)
    const [target, options] = remoteFetch.mock.calls[0]
    expect(String(target)).toBe(jwksUrl)
    expect(options?.redirect).toBe('manual')
  })

  it('rejects missing or malformed assertions and ignores the Access cookie', async () => {
    const { verifyAccessAssertion } = await import('../../worker/access')
    const cookieOnly = mediaRequest()
    cookieOnly.headers.set('Cookie', `CF_Authorization=${await token()}`)

    expect(await verifyAccessAssertion(mediaRequest(), accessEnv)).toBe(false)
    expect(await verifyAccessAssertion(mediaRequest('not-a-jwt'), accessEnv)).toBe(false)
    expect(await verifyAccessAssertion(cookieOnly, accessEnv)).toBe(false)
    expect(remoteFetch).not.toHaveBeenCalled()
  })

  it.each([
    ['missing issuer', { ACCESS_AUDIENCE: audience }],
    ['missing audience', { ACCESS_ISSUER: issuer }],
    ['insecure issuer', { ...accessEnv, ACCESS_ISSUER: issuer.replace('https:', 'http:') }],
    ['untrusted hostname', { ...accessEnv, ACCESS_ISSUER: `${issuer}.invalid` }],
    ['issuer with credentials', { ...accessEnv, ACCESS_ISSUER: issuer.replace('https://', 'https://user@') }],
    ['issuer with path', { ...accessEnv, ACCESS_ISSUER: `${issuer}/wrong` }],
    ['whitespace in audience', { ...accessEnv, ACCESS_AUDIENCE: `${audience} ` }],
  ])('denies %s before retrieving keys', async (_name, env) => {
    const { verifyAccessAssertion } = await import('../../worker/access')
    expect(await verifyAccessAssertion(mediaRequest(await token()), env)).toBe(false)
    expect(remoteFetch).not.toHaveBeenCalled()
  })

  it.each([
    ['wrong issuer', { iss: 'https://different-test.cloudflareaccess.com' }],
    ['wrong audience', { aud: 'b'.repeat(64) }],
    ['expired token', { exp: 1 }],
    ['future not-before', { nbf: 4_000_000_000 }],
    ['missing expiration', { exp: undefined }],
    ['missing issuance time', { iat: undefined }],
    ['missing subject', { sub: undefined }],
    ['empty service-token subject', { sub: '' }],
    ['global session token', { type: 'org' }],
  ] as const)('denies a signed token with %s', async (_name, overrides) => {
    const { verifyAccessAssertion } = await import('../../worker/access')
    expect(await verifyAccessAssertion(mediaRequest(await token(overrides)), accessEnv)).toBe(false)
  })

  it('rejects the wrong signature and unknown key ID', async () => {
    const { verifyAccessAssertion } = await import('../../worker/access')
    expect(await verifyAccessAssertion(mediaRequest(await token({}, rotated, first.kid)), accessEnv)).toBe(false)
    expect(await verifyAccessAssertion(mediaRequest(await token({}, rotated)), accessEnv)).toBe(false)
    expect(remoteFetch).toHaveBeenCalledTimes(1)
  })

  it('rejects an unsupported signing algorithm before fetching keys', async () => {
    const { verifyAccessAssertion } = await import('../../worker/access')
    const signed = await new SignJWT(claims()).setProtectedHeader({ alg: 'HS256', kid: first.kid }).sign(new Uint8Array(32))
    expect(await verifyAccessAssertion(mediaRequest(signed), accessEnv)).toBe(false)
    expect(remoteFetch).not.toHaveBeenCalled()
  })

  it('rejects a signed token without a key ID even if the JWKS has only one key', async () => {
    const { verifyAccessAssertion } = await import('../../worker/access')
    const signed = await new SignJWT(claims()).setProtectedHeader({ alg: 'RS256' }).sign(first.privateKey)
    expect(await verifyAccessAssertion(mediaRequest(signed), accessEnv)).toBe(false)
  })

  it('refreshes a rotated key after the JWKS cooldown', async () => {
    const { verifyAccessAssertion } = await import('../../worker/access')
    expect(await verifyAccessAssertion(mediaRequest(await token()), accessEnv)).toBe(true)
    remoteFetch.mockImplementation(async () => Response.json({ keys: [rotated.jwk] }))
    expect(await verifyAccessAssertion(mediaRequest(await token({}, rotated)), accessEnv)).toBe(false)
    expect(remoteFetch).toHaveBeenCalledTimes(1)

    vi.setSystemTime(Date.now() + 5_001)
    expect(await verifyAccessAssertion(mediaRequest(await token({}, rotated)), accessEnv)).toBe(true)
    expect(remoteFetch).toHaveBeenCalledTimes(2)
    expect(await verifyAccessAssertion(mediaRequest(await token()), accessEnv)).toBe(false)
  })

  it('fails closed when a new or expired JWKS cache cannot be refreshed', async () => {
    const { verifyAccessAssertion } = await import('../../worker/access')
    remoteFetch.mockRejectedValueOnce(new Error('network unavailable'))
    expect(await verifyAccessAssertion(mediaRequest(await token()), accessEnv)).toBe(false)
    expect(await verifyAccessAssertion(mediaRequest(await token()), accessEnv)).toBe(true)

    vi.setSystemTime(Date.now() + 300_001)
    remoteFetch.mockResolvedValueOnce(new Response('unavailable', { status: 503 }))
    expect(await verifyAccessAssertion(mediaRequest(await token()), accessEnv)).toBe(false)
    expect(remoteFetch).toHaveBeenCalledTimes(3)
  })

  it('does not follow a redirect from the trusted JWKS endpoint', async () => {
    const { verifyAccessAssertion } = await import('../../worker/access')
    remoteFetch.mockResolvedValueOnce(Response.redirect('https://untrusted.test/keys.json'))
    expect(await verifyAccessAssertion(mediaRequest(await token()), accessEnv)).toBe(false)
    expect(remoteFetch).toHaveBeenCalledTimes(1)
  })
})

describe('team media routing', () => {
  it('keeps catalog media closed by default, and protects canonical and legacy requests when enabled', async () => {
    const { default: worker } = await import('../../worker/index')
    const { env, head, get } = teamEnv()
    const enabled = { ...env, TEAM_MEDIA_ENABLED: 'true' }
    const signed = await token()
    const paths = ['/media/CC-WMEG-01/CC-WMEG-01-v1/MA-CC-WMEG-01', '/audio/ingested/CC-WMEG-01.mp3']

    for (const path of paths) {
      expect((await worker.fetch(mediaRequest(signed, 'HEAD', `https://${hostname}`, path), env)).status).toBe(404)
      expect((await worker.fetch(mediaRequest(undefined, 'HEAD', `https://${hostname}`, path), enabled)).status).toBe(404)
    }
    expect(head).not.toHaveBeenCalled()

    for (const path of paths) {
      const response = await worker.fetch(mediaRequest(signed, 'HEAD', `https://${hostname}`, path), enabled)
      expect(response.status).toBe(200)
      expect(response.headers.get('Content-Type')).toBe('audio/mpeg')
      expect(response.headers.get('Cache-Control')).toBe('private, no-store, no-transform')
    }
    expect(head.mock.calls).toEqual([['licensed/CC-WMEG-01.mp3'], ['licensed/CC-WMEG-01.mp3']])
    expect(get).not.toHaveBeenCalled()
  })

  it('does zero R2 operations for denied requests to a mapped asset', async () => {
    const { createTeamWorker } = await import('../../worker/index')
    const { env, head, get } = teamEnv()
    const worker = createTeamWorker(allowlist)
    const signed = await token()
    const requests = [
      [mediaRequest(), env],
      [mediaRequest('malformed', 'HEAD'), env],
      [mediaRequest(await token({ aud: 'wrong' })), env],
      [mediaRequest(await token({}, rotated, first.kid)), env],
      [mediaRequest(signed), { ...env, ACCESS_AUDIENCE: undefined }],
      [mediaRequest(signed, 'GET', 'https://alternate.muftaraq.test'), env],
      [mediaRequest(signed, 'GET', 'http://127.0.0.1:8788'), { ...env, TEAM_HOSTNAME: '127.0.0.1' }],
    ] as const

    for (const [request, settings] of requests) {
      const response = await worker.fetch(request, settings)
      expect(response.status).toBe(404)
      expect(response.headers.get('Content-Type')).toMatch(/^text\/plain/)
    }
    expect(head).not.toHaveBeenCalled()
    expect(get).not.toHaveBeenCalled()
  })

  it('delegates a verified mapped HEAD to the existing media handler', async () => {
    const { createTeamWorker } = await import('../../worker/index')
    const { env, head, get } = teamEnv()
    const response = await createTeamWorker(allowlist).fetch(mediaRequest(await token(), 'HEAD'), env)

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Length')).toBe('16')
    expect(response.body).toBeNull()
    expect(head).toHaveBeenCalledExactlyOnceWith('fixture.bin')
    expect(get).not.toHaveBeenCalled()
  })

  it('returns a plain 404 with no R2 reads for verified requests to the empty team allowlist', async () => {
    const { default: worker } = await import('../../worker/index')
    const { env, head, get } = teamEnv()
    const request = mediaRequest(await token())
    request.headers.set('Accept', 'text/html')
    const response = await worker.fetch(request, env)

    expect(response.status).toBe(404)
    expect(response.headers.get('Content-Type')).toMatch(/^text\/plain/)
    expect(await response.text()).toBe('Not found')
    expect(head).not.toHaveBeenCalled()
    expect(get).not.toHaveBeenCalled()
  })
})
