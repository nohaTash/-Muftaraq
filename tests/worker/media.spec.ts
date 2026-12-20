import { expect, test, type APIResponse, type Locator, type Page } from '@playwright/test'
import fixtures from './media-fixtures.json' with { type: 'json' }

const sequence = Buffer.from(Array.from({ length: 256 }, (_, index) => index))
const localMediaPath = fixtures.bytes.path

function expectPrivate(response: APIResponse) {
  expect(response.headers()['cache-control']).toBe('private, no-store, no-transform')
  expect(response.headers()['cross-origin-resource-policy']).toBe('same-origin')
}

test('serves byte-exact GET, metadata-only HEAD and single ranges from local R2', async ({ request }) => {
  const full = await request.get(localMediaPath)
  expect(full.status()).toBe(200)
  expectPrivate(full)
  expect(full.headers()).toMatchObject({ 'content-type': 'application/octet-stream', 'content-length': '256', 'accept-ranges': 'bytes' })
  const tag = full.headers().etag
  expect(tag).toMatch(/^"[^\"]+"$/)
  expect(await full.body()).toEqual(sequence)

  const head = await request.head(localMediaPath, { headers: { Range: 'bytes=0-1' } })
  expect(head.status()).toBe(200)
  expectPrivate(head)
  expect(head.headers()).toMatchObject({ 'content-type': 'application/octet-stream', 'content-length': '256', 'accept-ranges': 'bytes', etag: tag })
  expect(head.headers()['content-range']).toBeUndefined()
  expect(await head.body()).toHaveLength(0)

  const ranges = [
    { header: 'bytes=0-3', start: 0, end: 3 },
    { header: 'bytes=252-', start: 252, end: 255 },
    { header: 'bytes=-4', start: 252, end: 255 },
    { header: 'bytes=255-999999999999999999999999', start: 255, end: 255 },
  ]
  for (const { header, start, end } of ranges) {
    const partial = await request.get(localMediaPath, { headers: { Range: header } })
    expect(partial.status(), header).toBe(206)
    expectPrivate(partial)
    expect(partial.headers()).toMatchObject({
      'content-type': 'application/octet-stream',
      'content-range': `bytes ${start}-${end}/256`,
      'content-length': String(end - start + 1),
      'accept-ranges': 'bytes',
      etag: tag,
    })
    expect(await partial.body()).toEqual(sequence.subarray(start, end + 1))
  }

  for (const header of ['bytes=256-', 'bytes=-0', 'bytes=999999999999999999999-']) {
    const response = await request.get(localMediaPath, { headers: { Range: header } })
    expect(response.status(), header).toBe(416)
    expect(response.headers()['content-range']).toBe('bytes */256')
    expect(response.headers()['content-length']).toBe('0')
    expect(await response.body()).toHaveLength(0)
  }

  for (const header of ['bytes=3-2', 'bytes=0-1,3-4', 'items=0-2', 'bytes=broken']) {
    const response = await request.get(localMediaPath, { headers: { Range: header } })
    expect(response.status(), header).toBe(200)
    expect(response.headers()['content-range']).toBeUndefined()
    expect(await response.body()).toEqual(sequence)
  }

  const matching = await request.get(localMediaPath, { headers: { Range: 'bytes=4-5', 'If-Range': tag } })
  expect(matching.status()).toBe(206)
  expect(await matching.body()).toEqual(sequence.subarray(4, 6))
  for (const validator of ['"stale"', `W/${tag}`, 'Fri, 18 Dec 2026 12:00:00 GMT']) {
    const response = await request.get(localMediaPath, { headers: { Range: 'bytes=4-5', 'If-Range': validator } })
    expect(response.status(), validator).toBe(200)
    expect(await response.body()).toEqual(sequence)
  }
})

test('keeps malformed, unknown and missing media out of SPA fallback', async ({ page, request }) => {
  for (const path of ['/media', '/media/', '/media/fixture-content/v1/unknown', fixtures.missing.path, `${localMediaPath}/`, '/media/fixture-content/v1/%62ytes']) {
    const response = await request.get(path, { headers: { Accept: 'text/html' } })
    expect(response.status(), path).toBe(404)
    expect(response.headers()['content-type']).toMatch(/^text\/plain/)
    expect(await response.text()).toBe('Not found')
  }
  const response = await request.post(localMediaPath)
  expect(response.status()).toBe(405)
  expect(response.headers().allow).toBe('GET, HEAD')
  expect((await page.goto('/media/unknown/v1/video'))?.status()).toBe(404)

  expect((await page.goto('/app/content/CC-WMEG-02'))?.status()).toBe(200)
  await expect(page.getByRole('heading', { name: 'مرجع المصدر' })).toBeVisible()
  expect((await page.reload())?.status()).toBe(200)
  await expect(page.getByRole('heading', { name: 'مرجع المصدر' })).toBeVisible()
})

test('keeps the separate team Worker closed to frontend and media requests', async ({ request }) => {
  for (const path of ['/', '/app/home', '/favicon.png', localMediaPath, fixtures.audio.path, fixtures.video.path]) {
    const response = await request.get(`http://127.0.0.1:8788${path}`)
    expect(response.status(), path).toBe(404)
    expect(response.headers()['content-type']).toMatch(/^text\/plain/)
    expect(await response.text()).toBe('Not found')
  }
})

async function playNative(page: Page, kind: 'audio' | 'video', path: string) {
  // Media requests are issued by the browser itself. No routes intercept or fulfill them.
  await page.evaluate(async ({ kind, path }) => {
    const media = document.createElement(kind)
    media.id = `fixture-${kind}`
    media.muted = true
    media.preload = 'auto'
    media.src = path
    document.body.append(media)
    await media.play()
  }, { kind, path })
  return page.locator(`#fixture-${kind}`)
}

async function seek(media: Locator, seconds: number) {
  return media.evaluate((element: HTMLMediaElement, target) => new Promise<number>((resolve, reject) => {
    element.addEventListener('seeked', () => resolve(element.currentTime), { once: true })
    element.addEventListener('error', () => reject(new Error('Native seek failed')), { once: true })
    element.currentTime = target
  }), seconds)
}

test('starts and seeks native audio and video with actual HTTP 206 responses', async ({ page }) => {
  await page.goto('/app/home')
  for (const kind of ['audio', 'video'] as const) {
    const { path } = fixtures[kind]
    const response = page.waitForResponse(result => new URL(result.url()).pathname === path && result.status() === 206)
    const media = await playNative(page, kind, path)
    const ranged = await response
    expect(ranged.request().headers().range).toMatch(/^bytes=/)
    expect(ranged.headers()['content-range']).toMatch(/^bytes \d+-\d+\/\d+$/)
    await expect.poll(() => media.evaluate((element: HTMLMediaElement) => element.currentTime)).toBeGreaterThan(0.1)
    const duration = await media.evaluate((element: HTMLMediaElement) => element.duration)
    expect(duration).toBeGreaterThan(3)
    const forward = duration * 0.7
    expect(await seek(media, forward)).toBeCloseTo(forward, 0)
    expect(await seek(media, 1)).toBeCloseTo(1, 0)
    await media.evaluate((element: HTMLMediaElement) => { element.pause(); element.removeAttribute('src'); element.load(); element.remove() })
  }
})

test('cancels an in-flight native transfer when switching from audio to video', async ({ page }) => {
  await page.goto('/app/home')
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  const audioRequests = new Set<string>()
  const canceled = new Set<string>()
  cdp.on('Network.requestWillBeSent', event => {
    if (new URL(event.request.url).pathname === fixtures.audio.path) audioRequests.add(event.requestId)
  })
  cdp.on('Network.loadingFailed', event => {
    if (audioRequests.has(event.requestId) && event.canceled) canceled.add(event.requestId)
  })
  // Limit the network rate so the existing MP3 still has bytes in flight when the source is released.
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: 128 * 1024, uploadThroughput: -1 })
  const audio = await playNative(page, 'audio', fixtures.audio.path)
  await audio.evaluate((element: HTMLMediaElement) => { element.pause(); element.removeAttribute('src'); element.load(); element.remove() })
  await expect.poll(() => canceled.size).toBeGreaterThan(0)
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
  const video = await playNative(page, 'video', fixtures.video.path)
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0.1)
  await expect(page.locator('#fixture-audio')).toHaveCount(0)
})
