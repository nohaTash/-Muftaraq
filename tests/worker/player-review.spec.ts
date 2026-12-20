import { expect, test, type Page } from '@playwright/test'
import { mediaRoute } from '../../src/data/knowledge/mediaRoute'
import identities from '../../src/data/knowledge/team-review-identities.json' with { type: 'json' }
import type { DeferredFork } from '../../src/types/branching'
import type { LearningEvent, ListeningInterval, ListeningSession, PlaybackProgress } from '../../src/types/listening'
import media from './player-review-media.json' with { type: 'json' }

type ReviewWindow = Window & { r2Audio?: HTMLAudioElement[]; r2Started?: string[] }
const origin = mediaRoute(media.origin)
const video = mediaRoute(media.video)
const [episode1, episode2] = identities
const decision = (page: Page) => page.getByRole('region', { name: 'Choose your path' })
const journey = (page: Page) => page.getByRole('link', { name: 'Summary of this journey' })
const pathFinished = (page: Page) => page.getByRole('status').filter({ hasText: 'Selected path finished' })

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const review = Object.assign(window, { r2Audio: [] as HTMLAudioElement[], r2Started: [] as string[] })
    window.Audio = new Proxy(window.Audio, { construct(target, args) {
      const audio = Reflect.construct(target, args) as HTMLAudioElement
      review.r2Audio.push(audio)
      audio.addEventListener('playing', () => {
        if (audio.currentSrc) review.r2Started.push(new URL(audio.currentSrc).pathname)
      })
      return audio
    } })
  })
})

async function active(page: Page) {
  return page.evaluate(() => [...((window as ReviewWindow).r2Audio ?? []), ...document.querySelectorAll('video')]
    .filter(element => !element.paused && element.currentSrc)
    .map(element => ({ path: new URL(element.currentSrc).pathname, seconds: element.currentTime })))
}

async function expectSource(page: Page, path: string) {
  await expect.poll(async () => (await active(page)).map(item => item.path)).toEqual([path])
}

async function readStore<T>(page: Page, name: string): Promise<T[]> {
  return page.evaluate((storeName) => new Promise<T[]>((resolve, reject) => {
    const open = indexedDB.open('muftaraq')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction(storeName, 'readonly')
      const read = tx.objectStore(storeName).getAll()
      tx.oncomplete = () => { db.close(); resolve(read.result) }
      tx.onabort = () => { db.close(); reject(tx.error) }
    }
  }), name)
}

async function sessionId(page: Page) {
  const href = await journey(page).getAttribute('href')
  const id = href?.split('/').at(-1)
  expect(id).toBeTruthy()
  return decodeURIComponent(id!)
}

async function interactive(page: Page, remember = true) {
  await page.goto(`/app/content/${media.origin.contentId}`)
  await page.getByRole('button', { name: 'Interactive Listening', exact: true }).click()
  await expect.poll(() => page.evaluate(path => (window as ReviewWindow).r2Started?.includes(path), origin)).toBe(true)
  await expect(decision(page)).toBeVisible()
  if (remember) {
    await page.getByText('Branching settings', { exact: true }).click()
    await page.getByRole('checkbox', { name: 'Remember this session’s path on this device' }).check()
  }
  return sessionId(page)
}

function partialStatuses(page: Page) {
  const ranged = new Set<string>()
  page.on('response', response => {
    if (response.status() === 206 && response.request().headers().range && response.headers()['content-range']) {
      ranged.add(new URL(response.url()).pathname)
    }
  })
  return ranged
}

test('legacy audio aliases share the same R2 representation as stable media paths', async ({ request }) => {
  for (const identity of identities) {
    const options = { headers: { Range: 'bytes=0-31' } }
    const legacy = await request.get(identity.legacyPath, options)
    const canonical = await request.get(mediaRoute(identity), options)
    expect(legacy.status()).toBe(206)
    expect(canonical.status()).toBe(206)
    expect(legacy.headers()['cache-control']).toBe('private, no-store, no-transform')
    expect(legacy.headers().etag).toBe(canonical.headers().etag)
    expect(legacy.headers()['content-range']).toBe(canonical.headers()['content-range'])
    expect(await legacy.body()).toEqual(await canonical.body())
  }
})

test('the actual player streams and seeks during Free Listening without opening the fixture fork', async ({ page }) => {
  const ranged = partialStatuses(page)
  await page.goto(`/app/content/${episode2.contentId}`)
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  await expectSource(page, mediaRoute(episode2))
  await expect.poll(async () => (await active(page))[0]?.seconds).toBeGreaterThan(.5)
  await page.getByRole('button', { name: 'Forward 15 seconds', exact: true }).click()
  await expect.poll(async () => (await active(page))[0]?.seconds).toBeGreaterThan(15)
  await page.getByRole('button', { name: 'Back 15 seconds', exact: true }).click()
  await expect.poll(async () => (await active(page))[0]?.seconds).toBeLessThan(6)
  expect(ranged.has(mediaRoute(episode2))).toBe(true)

  await page.goto(`/app/content/${media.origin.contentId}`)
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  await expectSource(page, origin)
  await expect.poll(async () => (await active(page))[0]?.seconds).toBeGreaterThan(2)
  await expect(decision(page)).toHaveCount(0)
})

test('the standalone video seeks forward and backward through the native player', async ({ page }) => {
  const ranged = partialStatuses(page)
  await page.goto(`/app/content/${media.video.contentId}`)
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  await expectSource(page, video)
  await expect(page.locator('main video')).toHaveCount(1)
  await expect.poll(async () => (await active(page))[0]?.seconds).toBeGreaterThan(.5)
  await page.getByRole('button', { name: 'Forward 15 seconds', exact: true }).click()
  await expect.poll(async () => (await active(page))[0]?.seconds).toBeGreaterThan(15)
  await page.getByRole('button', { name: 'Back 15 seconds', exact: true }).click()
  await expect.poll(async () => (await active(page))[0]?.seconds).toBeLessThan(6)
  expect(ranged.has(video)).toBe(true)
})

test('interactive audio, video and licensed audio share the session and honor the authored return and evidence', async ({ page }) => {
  const ranged = partialStatuses(page)
  const session = await interactive(page)
  await decision(page).getByRole('button', { name: 'Video then audio and return', exact: true }).click()
  await expectSource(page, video)
  await expect(page.locator('main video')).toHaveCount(1)
  await expectSource(page, mediaRoute(episode1))
  await expect(page.locator('main video')).toHaveCount(0)
  await expectSource(page, origin)
  await expect.poll(async () => (await active(page))[0]?.seconds).toBeGreaterThanOrEqual(6.2)
  expect(await sessionId(page)).toBe(session)
  for (const path of [origin, video, mediaRoute(episode1)]) expect(ranged.has(path)).toBe(true)

  await expect.poll(async () => (await readStore<ListeningInterval>(page, 'intervals'))
    .filter(item => item.sessionId === session && item.branch)
    .map(item => [item.contentId, item.versionId, item.mediaId, item.startMs, item.endMs])).toEqual([
    [media.video.contentId, media.video.versionId, media.video.mediaId, 2200, 5600],
    [episode1.contentId, episode1.versionId, episode1.mediaId, 5000, 7000],
  ])
  await expect.poll(async () => (await readStore<LearningEvent>(page, 'learningEvents')).filter(event => event.sessionId === session)
    .some(event => event.kind === 'return' && event.positionMs === 6200)).toBe(true)
  await page.goto(`/app/summary/${encodeURIComponent(session)}`)
  await expect(page.getByTestId('session-media-evidence').filter({ hasText: 'Local R2 synthetic video' })).toBeVisible()
})

test('a divergent video completes without returning or completing the original session', async ({ page }) => {
  const session = await interactive(page)
  await decision(page).getByRole('button', { name: 'Finish in video', exact: true }).click()
  await expectSource(page, video)
  await expect(pathFinished(page)).toBeVisible()
  expect(await active(page)).toEqual([])
  await expect.poll(async () => (await readStore<LearningEvent>(page, 'learningEvents')).filter(event => event.sessionId === session)
    .map(event => event.kind).slice(-2)).toEqual(['clip', 'divergent-end'])
  expect((await readStore<ListeningSession>(page, 'sessions')).find(item => item.id === session)?.completedAt).toBeNull()
})

test('a deferred option resumes after reload and keeps its evidence and checkpoint separate from the origin', async ({ page }) => {
  const original = await interactive(page)
  await decision(page).getByRole('button', { name: 'Defer and continue', exact: true }).click()
  await expectSource(page, origin)
  const knowledge = page.getByRole('link', { name: 'My Knowledge', exact: true }).filter({ visible: true })
  const options = page.getByRole('region', { name: 'Deferred exploration' })
  const open = options.getByRole('button', { name: 'Video then audio and return', exact: true })
  await knowledge.click()
  await open.click()
  await expectSource(page, video)
  const first = await sessionId(page)
  expect(first).not.toBe(original)
  await expect.poll(async () => (await active(page))[0]?.seconds).toBeGreaterThan(2.8)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  const deferred = async () => (await readStore<DeferredFork>(page, 'deferred')).find(item => item.originSessionId === original)
    ?.options.find(option => option.optionId === 'local-r2-return')
  await expect.poll(async () => (await deferred())?.positionMs).toBeGreaterThan(2800)
  const paused = (await deferred())!.positionMs!
  await knowledge.click()
  await expect(options.getByRole('progressbar')).toBeVisible()
  await page.reload()
  await expect(options.getByRole('progressbar')).toBeVisible()
  await open.click()
  await expectSource(page, video)
  const reopened = await sessionId(page)
  expect(reopened).not.toBe(original)
  expect((await active(page))[0].seconds * 1000).toBeGreaterThanOrEqual(paused - 200)
  await expectSource(page, mediaRoute(episode1))
  await expect(pathFinished(page)).toBeVisible()
  await expect.poll(async () => (await deferred())?.status).toBe('completed')
  expect((await readStore<ListeningSession>(page, 'sessions')).find(item => item.id === reopened)?.exploration?.originSessionId).toBe(original)
  expect((await readStore<PlaybackProgress>(page, 'progress')).find(item => item.contentId === media.origin.contentId)?.sessionId).toBe(original)
  expect((await readStore<ListeningInterval>(page, 'intervals')).filter(item => item.sessionId === original && item.branch)).toEqual([])
})

test('an actual R2 404 leaves branch evidence empty and offers paused recovery', async ({ page }) => {
  const session = await interactive(page)
  const failure = page.waitForResponse(response => new URL(response.url()).pathname === mediaRoute(media.missing) && response.status() === 404)
  await decision(page).getByRole('button', { name: 'Open missing video', exact: true }).click()
  expect((await failure).headers()['content-type']).toMatch(/^text\/plain/)
  const recover = page.getByRole('button', { name: 'Go to the original recording (paused)' })
  await expect(recover).toBeVisible()
  expect(await active(page)).toEqual([])
  await recover.click()
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Playback position' })).toHaveValue('4000')
  await expect.poll(async () => (await readStore<PlaybackProgress>(page, 'progress')).find(item => item.sessionId === session)?.positionMs).toBe(4300)
  expect((await readStore<ListeningInterval>(page, 'intervals')).filter(item => item.sessionId === session && item.branch)).toEqual([])
})

test.describe('without listening-history consent', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('shows current evidence in the app and leaves no persisted session after reload', async ({ page }) => {
    const session = await interactive(page, false)
    await decision(page).getByRole('button', { name: 'Finish in video', exact: true }).click()
    await expectSource(page, video)
    await expect(pathFinished(page)).toBeVisible()
    await journey(page).click()
    await expect(page).toHaveURL(new RegExp(`/app/summary/${session}$`))
    await expect(page.getByTestId('session-media-evidence').filter({ hasText: 'Local R2 synthetic video' })).toBeVisible()
    expect(await readStore<ListeningSession>(page, 'sessions')).toEqual([])
    expect(await readStore<ListeningInterval>(page, 'intervals')).toEqual([])
    expect(await readStore<PlaybackProgress>(page, 'progress')).toEqual([])
    await page.reload()
    await expect(page.getByTestId('session-media-evidence')).toHaveCount(0)
  })
})
