import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { BranchGraph, ForkOption } from '../../src/types/branching'
import type { Content } from '../../src/types/media'
import type { BranchSession } from '../../src/types/branching'
import type { SessionEvidence } from '../../src/types/listening'
import { syntheticAsset, syntheticText } from '../fixtures/branching'

const video = readFileSync(new URL('../fixtures/synthetic-motion.mp4', import.meta.url))
const clipLicense = syntheticAsset('fixture', 18000).license
const issue = (id: string, title: string, url: string, durationMs: number, picture = false): Content => ({
  id, versionId: `${id}-v1`, programId: 'PRG-WMEG', origin: 'real', type: 'interactive',
  title: syntheticText(title, title), description: syntheticText('مادة اختبار تقنية', 'Technical fixture'),
  audio: { id: `asset-${id}`, url, durationMs, kind: 'licensed', license: clipLicense,
    ...(picture ? { video: { width: 320, height: 180 } } : {}) },
  segments: [{ id: `${id}-s1`, contentId: id, index: 0, startMs: 0, endMs: durationMs, title: syntheticText('قسم اختباري', 'Test section') }],
})
const a = issue('V2-A', 'Technical audio origin', '/audio/cc/wikimedia-egypt-podcast-ep02.mp3', 1494613)
const b = issue('V2-B', 'Technical audio destination', '/audio/ingested/CC-WMEG-01.mp3', 1783502)
const v = issue('V2-V', 'Synthetic video origin', '/test-branch-video/origin.mp4', 18000, true)
const w = issue('V2-W', 'Synthetic video destination', '/test-branch-video/destination.mp4', 18000, true)
const missing = issue('V2-MISSING', 'Missing video fixture', '/test-branch-video/missing.mp4', 18000, true)
const short = issue('V2-SHORT', 'Incorrect duration fixture', '/test-branch-video/short.mp4', 21000, true)
const range = (dest: Content, id: string, startMs: number, endMs: number) => ({
  id, startMs, endMs, title: dest.title, media: dest.audio!,
  source: { contentId: dest.id, versionId: dest.versionId, mediaId: dest.audio!.id },
})
const option = (id: string, en: string, path: ForkOption['path']): ForkOption => ({
  id, title: syntheticText(en, en), purpose: syntheticText('اختبار تقني للتشغيل', 'Technical playback verification'), path,
})
function graph(content: Content, options: ForkOption[]): BranchGraph {
  return {
    contentId: content.id, versionId: content.versionId, forks: [{
      id: `${content.id}-fork`, atMs: 1500, segmentId: content.segments[0].id,
      context: syntheticText('قرار تقني للاختبار', 'Technical test decision'),
      defaultChoice: 'continue', decisionSeconds: null, options,
    }],
  }
}
a.branchGraph = graph(a, [
  option('mixed', 'Video then audio and return', { kind: 'return', returnAtMs: 4200,
    clips: [range(w, 'video-first', 2200, 4900), range(b, 'audio-second', 8000, 10500)] }),
  option('technical-return', 'Cross recording and return', { kind: 'return', returnAtMs: 4200,
    clips: [range(b, 'licensed-return', 8000, 10500)] }),
  option('technical-end', 'Finish in other audio', { kind: 'divergent', clips: [range(b, 'licensed-end', 11000, 13000)] }),
])
v.branchGraph = graph(v, [
  option('video-return', 'Video return', { kind: 'return', returnAtMs: 6600,
    clips: [range(w, 'video-return-clip', 2300, 4500)] }),
  option('video-end', 'Finish in other video', { kind: 'divergent', clips: [range(w, 'video-end-clip', 7300, 10100)] }),
  option('video-audio', 'Audio then return to video', { kind: 'return', returnAtMs: 6600,
    clips: [range(b, 'video-audio-clip', 5000, 7000)] }),
])
const failed = issue('V2-FAILED', 'Unavailable destination origin', a.audio!.url, a.audio!.durationMs)
failed.branchGraph = graph(failed, [
  option('missing', 'Open missing video', { kind: 'return', returnAtMs: 4100, clips: [range(missing, 'missing-clip', 5000, 6000)] }),
  option('short', 'Open shorter video', { kind: 'return', returnAtMs: 4100, clips: [range(short, 'short-clip', 18500, 19500)] }),
])
const fixtures = [a, b, v, w, failed, missing, short]

test.use({ locale: 'en-US', reducedMotion: 'reduce' })

async function install(page: Page) {
  await page.route((url) => url.pathname.endsWith('/src/data/seed/catalog.ts'), async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: `${await response.text()}\nseedContents.push(...${JSON.stringify(fixtures)});\n` })
  })
  await page.route('**/test-branch-video/*.mp4', async (route) => {
    if (new URL(route.request().url()).pathname.endsWith('/missing.mp4')) {
      await route.fulfill({ status: 404 })
      return
    }
    const headers = { 'content-type': 'video/mp4', 'accept-ranges': 'bytes' }
    const match = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range ?? '')
    if (!match) return route.fulfill({ headers, body: video })
    const from = Number(match[1])
    const to = match[2] ? Math.min(Number(match[2]), video.length - 1) : video.length - 1
    if (from > to) return route.fulfill({ status: 416, headers: { ...headers, 'content-range': `bytes */${video.length}` } })
    await route.fulfill({ status: 206, headers: { ...headers, 'content-range': `bytes ${from}-${to}/${video.length}` }, body: video.subarray(from, to + 1) })
  })
  await page.addInitScript(() => {
    const registry = Object.assign(window, { testAudio: [] as HTMLAudioElement[] })
    window.Audio = new Proxy(window.Audio, { construct(target, args) {
      const element = Reflect.construct(target, args) as HTMLAudioElement
      registry.testAudio.push(element)
      return element
    } })
  })
}

async function player(page: Page): Promise<{
  sessionId: string | null; contentId: string | null; branch: BranchSession; positionMs: number; originalMs: number
}> {
  return page.evaluate(async (path) => (await import(path)).usePlayer.getState(), '/src/features/player/playerStore.ts')
}
async function evidence(page: Page, session: string): Promise<SessionEvidence> {
  return page.evaluate(async ({ path, session }) => (await import(path)).audioEngine.summaryEvidence(session),
    { path: '/src/features/player/audioEngine.ts', session })
}
async function activeSources(page: Page) {
  return page.evaluate(() => {
    const audio = (window as Window & { testAudio?: HTMLAudioElement[] }).testAudio ?? []
    return [...audio, ...document.querySelectorAll('video')].filter((item) => !item.paused)
      .map((item) => new URL(item.currentSrc || item.src).pathname)
  })
}
const decision = (page: Page) => page.getByRole('region', { name: 'Choose your path' })

async function enter(page: Page, content: Content) {
  await page.goto('/app/content/' + content.id)
  await page.getByRole('button', { name: 'Interactive Listening', exact: true }).click()
  await expect(decision(page)).toBeVisible({ timeout: 10000 })
  return (await player(page)).sessionId!
}

async function source(page: Page, url: string) {
  await expect.poll(() => activeSources(page)).toEqual([url])
}

const browserErrors = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page }, info) => {
  const console: string[] = []
  browserErrors.set(page, console)
  page.on('console', (message) => { if (message.type() === 'error') console.push(message.text()) })
  page.on('pageerror', (error) => console.push(error.message))
  info.annotations.push({ type: 'media', description: 'Licensed audio and generated test-only video. Technical links have no editorial meaning.' })
  await install(page)
})
test.afterEach(async ({ page }, info) => {
  await info.attach('browser-errors', { body: JSON.stringify(browserErrors.get(page) ?? []), contentType: 'application/json' })
})

test('audio to video to audio preserves one session, correct ranges and authored return', async ({ page }, info) => {
  const session = await enter(page, a)
  await page.getByText('Branching settings', { exact: true }).click()
  await page.getByRole('checkbox', { name: 'Remember this session’s path on this device' }).check()
  await page.screenshot({ path: info.outputPath('interactive-decision.png') })
  const choice = decision(page).getByRole('button', { name: 'Video then audio and return' })
  await choice.focus()
  await choice.press('Enter')
  await source(page, w.audio!.url)
  expect((await player(page)).positionMs).toBeGreaterThanOrEqual(2200)
  await expect(page.locator('main video')).toHaveCount(1)
  await page.screenshot({ path: info.outputPath('cross-content-branch.png') })
  await source(page, b.audio!.url)
  await expect(page.locator('video')).toHaveCount(0)
  await source(page, a.audio!.url)
  expect((await player(page)).sessionId).toBe(session)
  expect((await player(page)).originalMs).toBeGreaterThanOrEqual(4200)
  const trace = await evidence(page, session)
  expect(trace.events.map((event) => event.kind)).toEqual(['original', 'encounter', 'decision', 'clip', 'clip', 'return'])
  expect(trace.intervals.filter((span) => span.branch).map(({ contentId, startMs, endMs }) => [contentId, startMs, endMs]))
    .toEqual([[w.id, 2200, 4900], [b.id, 8000, 10500]])
  await page.goto(`/app/summary/${session}`)
  await expect(page.getByTestId('session-media-evidence').filter({ hasText: 'Synthetic video destination' })).toBeVisible()
  await expect(page.getByTestId('session-media-evidence').filter({ hasText: 'V2-MISSING' })).toHaveCount(0)
})

test('video to video can return to the authored anchor', async ({ page }) => {
  const session = await enter(page, v)
  await decision(page).getByRole('button', { name: 'Video return', exact: true }).click()
  await source(page, w.audio!.url)
  await source(page, v.audio!.url)
  expect((await player(page)).sessionId).toBe(session)
  expect((await player(page)).originalMs).toBeGreaterThanOrEqual(6600)
  await expect(page.locator('video')).toHaveCount(1)
})

test('video can play a bounded audio branch and return to the video element', async ({ page }) => {
  const session = await enter(page, v)
  await decision(page).getByRole('button', { name: 'Audio then return to video', exact: true }).click()
  await source(page, b.audio!.url)
  await expect(page.locator('video')).toHaveCount(0)
  await source(page, v.audio!.url)
  await expect(page.locator('main video')).toHaveCount(1)
  expect((await player(page)).sessionId).toBe(session)
})

test('divergent video ends independently without recording an origin completion', async ({ page }, info) => {
  const session = await enter(page, v)
  await decision(page).getByRole('button', { name: 'Finish in other video' }).click()
  await source(page, w.audio!.url)
  await expect.poll(async () => (await player(page)).branch.pathCompleted, { timeout: 12000 }).toBe(true)
  const trace = await evidence(page, session)
  expect(trace.session.completedAt).toBeNull()
  expect(trace.events.at(-1)?.kind).toBe('divergent-end')
  expect(trace.events.some((event) => event.kind === 'return')).toBe(false)
  expect((await player(page)).originalMs).toBe(1500)
  await page.screenshot({ path: info.outputPath('divergent-video-ended.png') })
})

test('real audio crosses a technical branch and returns', async ({ page }) => {
  const session = await enter(page, a)
  await decision(page).getByRole('button', { name: 'Cross recording and return' }).click()
  await source(page, b.audio!.url)
  await source(page, a.audio!.url)
  expect((await player(page)).sessionId).toBe(session)
  expect((await evidence(page, session)).intervals.some((span) => span.contentId === b.id && span.startMs === 8000)).toBe(true)
})

test('real audio can finish a divergent path without returning', async ({ page }) => {
  const independent = await enter(page, a)
  await decision(page).getByRole('button', { name: 'Finish in other audio' }).click()
  await source(page, b.audio!.url)
  await expect.poll(async () => (await player(page)).branch.pathCompleted, { timeout: 12000 }).toBe(true)
  expect((await evidence(page, independent)).events.at(-1)?.kind).toBe('divergent-end')
})

test('deferred video keeps partial progress after refresh and original checkpoint stays separate', async ({ page }, info) => {
  const originalSession = await enter(page, a)
  await decision(page).getByRole('button', { name: 'Defer and continue' }).click()
  await source(page, a.audio!.url)
  await page.getByRole('link', { name: 'My Knowledge', exact: true }).filter({ visible: true }).click()
  await page.getByRole('tab', { name: 'Deferred Exploration', exact: true }).click()
  const section = page.getByRole('region', { name: 'Deferred exploration' })
  const reopen = section.getByRole('button', { name: 'Video then audio and return' })
  await reopen.click()
  await source(page, w.audio!.url)
  await expect.poll(async () => (await player(page)).positionMs).toBeGreaterThan(2650)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  const first = (await player(page)).sessionId!
  expect(first).not.toBe(originalSession)
  await page.getByRole('link', { name: 'My Knowledge', exact: true }).filter({ visible: true }).click()
  await page.getByRole('tab', { name: 'Deferred Exploration', exact: true }).click()
  await expect(section.getByRole('progressbar')).toBeVisible()
  await page.reload()
  await expect(section.getByRole('progressbar')).toBeVisible()
  await page.screenshot({ path: info.outputPath('deferred-progress.png') })
  await reopen.click()
  await source(page, w.audio!.url)
  expect((await player(page)).positionMs).toBeGreaterThan(2600)
  await expect.poll(async () => (await player(page)).branch.pathCompleted, { timeout: 12000 }).toBe(true)
  const done = await evidence(page, (await player(page)).sessionId!)
  expect(done.events.at(-1)?.kind).toBe('deferred-end')
  const original = await evidence(page, originalSession)
  expect(original.intervals.some((span) => span.contentId === w.id)).toBe(false)
})

for (const [name, choice] of [['missing', 'Open missing video'], ['incorrect duration', 'Open shorter video']]) {
  test(`${name} destination preserves the session and offers paused recovery`, async ({ page }) => {
    const session = await enter(page, failed)
    await decision(page).getByRole('button', { name: choice }).click()
    await expect.poll(async () => (await player(page)).branch.unavailable).toBe(true)
    expect(await activeSources(page)).toEqual([])
    expect((await evidence(page, session)).intervals.every((span) => !span.branch)).toBe(true)
    await page.getByRole('button', { name: 'Go to the original recording (paused)' }).click()
    expect(await player(page)).toMatchObject({ sessionId: session, transport: 'paused', originalMs: 4100 })
  })
}

test('rapid requests leave exactly the last selected media active', async ({ page }) => {
  await page.goto('/app/home')
  await page.evaluate(async (paths) => {
    const { audioEngine } = await import(paths[0])
    const { catalogRepository } = await import(paths[1])
    const ids = ['V2-V', 'V2-A', 'V2-W']
    await Promise.all(ids.map((id) => audioEngine.start(catalogRepository.getContent(id), { fromStart: true })))
  }, ['/src/features/player/audioEngine.ts', '/src/services/repositories/catalogRepository.ts'])
  await source(page, w.audio!.url)
  expect((await player(page)).contentId).toBe(w.id)
})

test.describe('without listening-history consent', () => {
  test.use({ storageState: { cookies: [], origins: [] } })
  test('keeps current session evidence in memory and does not restore it after reload', async ({ page }) => {
    const session = await enter(page, a)
    await decision(page).getByRole('button', { name: 'Cross recording and return' }).click()
    await source(page, b.audio!.url)
    await source(page, a.audio!.url)
    expect((await evidence(page, session)).intervals.some((span) => span.contentId === b.id)).toBe(true)
    const stored = await page.evaluate(async (path) => {
      const { listeningRepository } = await import(path)
      return { sessions: await listeningRepository.listSessions(), progress: await listeningRepository.listProgress() }
    }, '/src/services/repositories/listeningRepository.ts')
    expect(stored).toEqual({ sessions: [], progress: [] })
    await page.reload()
    await expect.poll(async () => (await player(page)).sessionId).toBeNull()
  })
})
