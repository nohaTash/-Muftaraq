import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

const id = 'ALHANOUF-SITT-SHAKHSIYAT-SAMMA'
const missing = 'SHAY-KAYF-TAQUL-LA'
const uncleared = 'FNJAN-KAYF-TAFHAM-NAFSAK'
const stable = (contentId: string) => `/media/${contentId}/${contentId}-fixture-v1/MA-${contentId}`
const path = stable(id)
const bytes = readFileSync('tests/fixtures/synthetic-motion.mp4')

test('only verified identities reach S3 and private media honors GET, HEAD and ranges', async ({ request }) => {
  const before = await (await request.get('/__r2-fixture-state')).json()
  for (const denied of [stable(missing), stable(uncleared), '/media/custom/v1/secret', '/media', `/video/ingested/${id}.mp4`]) {
    const response = await request.get(denied, { headers: { Accept: 'text/html' } })
    expect(response.status()).toBe(404)
    expect(response.headers()['content-type']).toMatch(/^text\/plain/)
  }
  expect((await request.get(path, { headers: { Origin: 'http://localhost:3000' } })).status()).toBe(404)
  expect((await request.get(path, { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status()).toBe(404)
  expect((await request.post(path)).status()).toBe(405)
  expect(await (await request.get('/__r2-fixture-state')).json()).toEqual(before)

  const head = await request.head(path, { headers: { Range: 'bytes=0-1' } })
  expect(head.status()).toBe(200)
  expect(head.headers()['content-length']).toBe(String(bytes.length))
  const { etag } = head.headers()
  const range = await request.get(path, { headers: { Range: 'bytes=-32', 'If-Range': etag } })
  expect(range.status()).toBe(206)
  expect(range.headers()['content-range']).toBe(`bytes ${bytes.length - 32}-${bytes.length - 1}/${bytes.length}`)
  expect(range.headers()['cache-control']).toBe('private, no-store, no-transform')
  expect(await range.body()).toEqual(bytes.subarray(-32))
  const full = await request.get(path, { headers: { Range: 'bytes=0-32', 'If-Range': '"old"' } })
  expect(full.status()).toBe(200)
  expect(await full.body()).toEqual(bytes)
  const beyond = await request.get(path, { headers: { Range: `bytes=${bytes.length}-` } })
  expect(beyond.status()).toBe(416)
  expect(beyond.headers()['content-range']).toBe(`bytes */${bytes.length}`)
})

test('an object that disappears or changes after startup fails with a generic response', async ({ request }) => {
  try {
    await request.post('/__r2-fixture-state?state=missing')
    const missingObject = await request.get(path)
    expect(missingObject.status()).toBe(404)
    expect(await missingObject.text()).toBe('Not found')

    await request.post('/__r2-fixture-state?state=replaced')
    const replacedObject = await request.get(path, { headers: { Range: 'bytes=1-9' } })
    expect(replacedObject.status()).toBe(503)
    expect(await replacedObject.text()).toBe('Media unavailable')
  } finally {
    await request.post('/__r2-fixture-state')
  }
})

test('aborting a browser-facing byte request cancels the upstream stream', async ({ request, baseURL }) => {
  const controller = new AbortController()
  const response = await fetch(new URL(path, baseURL), { headers: { Range: 'bytes=13-' }, signal: controller.signal })
  expect(response.status).toBe(206)
  const read = response.body!.getReader()
  expect((await read.read()).value?.length).toBeGreaterThan(0)
  controller.abort()
  await expect.poll(async () => (await (await request.get('/__r2-fixture-state')).json()).cancelled).toBe(true)
})

test('the local app plays a synthetic R2 video, seeks natively, and retains ordinary audio', async ({ page, request }) => {
  for (const protectedPath of ['/.env.r2.local', '/local-r2/s3.ts', '/src/data/knowledge/catalog.local.json']) {
    expect((await request.get(protectedPath)).ok()).toBe(false)
  }
  const catalog = await request.get('/@id/__x00__virtual:muftaraq-r2-catalog')
  expect(catalog.ok()).toBe(true)
  const module = await catalog.text()
  expect(module).toContain(`Synthetic R2 video ${id}`)
  expect(module).not.toMatch(/MUFTARAQ_R2_|SYNTHETICACCESSKEY|syntheticfixturesecret|SHAY-KAYF-TAQUL-LA|FNJAN-KAYF-TAFHAM-NAFSAK/)
  const ranged = page.waitForResponse(response => new URL(response.url()).pathname === path && response.status() === 206)
  await page.goto(`/app/content/${id}`)
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  const video = page.locator('main video')
  await expect(video).toBeVisible()
  await expect.poll(() => video.evaluate(element => (element as HTMLVideoElement).currentTime)).toBeGreaterThan(.5)
  await page.getByRole('button', { name: 'Forward 15 seconds', exact: true }).click()
  await expect.poll(() => video.evaluate(element => (element as HTMLVideoElement).currentTime)).toBeGreaterThan(15)
  await page.getByRole('button', { name: 'Back 15 seconds', exact: true }).click()
  await expect.poll(() => video.evaluate(element => (element as HTMLVideoElement).currentTime)).toBeLessThan(6)
  expect((await ranged).headers()['content-range']).toMatch(/^bytes /)

  const audio = page.waitForResponse(response => new URL(response.url()).pathname === '/audio/cc/wikimedia-egypt-podcast-ep02.mp3' &&
    [200, 206].includes(response.status()))
  await page.goto('/app/content/CC-WMEG-02')
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  await audio
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
})
