import { expect, test, type Page } from '@playwright/test'
import { episodeDraft } from '../../editorial/cc-wmeg-02/episodeDraft'

const reviewOrigin = 'http://127.0.0.1:5174'
const details = `/app/content/${episodeDraft.contentId}`
const originalFile = 'wikimedia-egypt-podcast-ep02.mp3'
const fork = episodeDraft.forks[0]
const option = fork.options.reduce((shortest, item) => item.durationMs < shortest.durationMs ? item : shortest)
const decision = (page: Page) => page.getByRole('region', { name: 'Choose your path' })

test.use({ baseURL: reviewOrigin, locale: 'en-US', reducedMotion: 'reduce' })

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('muftaraq:preferences', JSON.stringify({
      version: 1, state: { locale: 'en', theme: 'system', decisionSeconds: 5, listeningHistory: true },
    }))
    const state = Object.assign(window, { reviewAudio: [] as HTMLAudioElement[] })
    window.Audio = new Proxy(window.Audio, {
      construct(target, args) {
        const audio = Reflect.construct(target, args) as HTMLAudioElement
        state.reviewAudio.push(audio)
        return audio
      },
    })
  })
})

function audioState(page: Page) {
  return page.evaluate(() => {
    const elements = (window as Window & { reviewAudio?: HTMLAudioElement[] }).reviewAudio ?? []
    const audio = elements[0]
    return {
      count: elements.length,
      position: Math.round((audio?.currentTime ?? 0) * 1000),
      paused: audio?.paused ?? true,
      source: audio?.src ?? '',
    }
  })
}

function rows<T>(page: Page, store: string) {
  return page.evaluate((name) => new Promise<T[]>((resolve, reject) => {
    const request = indexedDB.open('muftaraq')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction(name, 'readonly')
      const get = tx.objectStore(name).getAll()
      get.onsuccess = () => resolve(get.result)
      get.onerror = () => reject(get.error)
      tx.oncomplete = () => db.close()
    }
  }), store)
}

async function seekBeforeFork(page: Page, atMs = fork.atMs) {
  const slider = page.getByRole('slider')
  const position = Math.floor((atMs - 2500) / 1000) * 1000
  await slider.focus()
  await slider.fill(String(position))
  await slider.press('Tab')
  await expect.poll(async () => (await audioState(page)).position).toBeGreaterThanOrEqual(position)
}

async function openPlayer(page: Page, mode: 'Listen' | 'Interactive Listening') {
  await page.goto(details)
  await expect(page.getByRole('heading', { level: 1, name: /Editorial review draft/ })).toBeVisible()
  await page.getByRole('button', { name: mode, exact: true }).click()
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  await page.getByText(/^\W*2×\W*$/).click()
}

for (const point of episodeDraft.forks) for (const choice of point.options) {
  test(`real audio follows ${choice.id} and returns to its authored anchor`, async ({ page }, info) => {
    test.setTimeout(60_000)
    await openPlayer(page, 'Interactive Listening')
    await page.getByText('Branching settings', { exact: true }).click()
    await page.getByRole('checkbox', { name: 'Remember this session’s path on this device' }).check()
    await seekBeforeFork(page, point.atMs)
    await expect(decision(page)).toContainText(point.context.en)
    await page.screenshot({ path: info.outputPath('intra-content-branch-and-return.png') })
    expect(await audioState(page)).toMatchObject({ count: 1, paused: true, source: expect.stringContaining(originalFile) })
    expect(Math.abs((await audioState(page)).position - point.atMs)).toBeLessThan(150)
    await expect.poll(async () => (await rows(page, 'balance')).length).toBe(1)
    const balance = await rows(page, 'balance')
    await page.waitForTimeout(400)
    expect(await rows(page, 'balance')).toEqual(balance)
    await decision(page).getByRole('button', { name: choice.title.en, exact: true }).click()
    await expect.poll(async () => {
      const state = await audioState(page)
      return state.position >= choice.startMs && state.position < choice.endMs && !state.paused
    }).toBe(true)
    expect(await audioState(page)).toMatchObject({ count: 1, source: expect.stringContaining(originalFile) })
    await expect.poll(async () => {
      const state = await audioState(page)
      return state.position >= point.atMs && state.position < point.atMs + 2300 && !state.paused
    }, { timeout: Math.ceil(choice.durationMs / 2) + 6000, intervals: [100, 200] }).toBe(true)
    expect(await rows(page, 'sessions')).toHaveLength(1)
    await expect.poll(async () => (await rows<{ endMs: number; branch?: { optionId: string } }>(page, 'intervals'))
      .some((interval) => interval.branch?.optionId === choice.id && interval.endMs === choice.endMs)).toBe(true)
    const evidence = await rows<{ startMs: number; endMs: number; branch?: { optionId: string } }>(page, 'intervals')
    const returnEvidence = evidence.filter((interval) => interval.branch?.optionId === choice.id)
    expect(returnEvidence[0].startMs).toBe(choice.startMs)
    expect(returnEvidence.at(-1)?.endMs).toBe(choice.endMs)
    const original = evidence.filter((interval) => !interval.branch)
    expect(original.every((interval) => interval.endMs - interval.startMs < 10_000)).toBe(true)
    // The source reference now sits folded under the media; open it to check the attribution link.
    await page.getByText('Source and licence', { exact: true }).click()
    await expect(page.getByRole('link', { name: 'Open the original file' })).toHaveAttribute('href', /commons\.wikimedia\.org/)
  })
}

test('review Free remains uninterrupted, then Interactive times out to the authored default', async ({ page }) => {
  await openPlayer(page, 'Listen')
  await seekBeforeFork(page)
  await expect.poll(async () => (await audioState(page)).position).toBeGreaterThan(fork.atMs + 150)
  expect((await audioState(page)).paused).toBe(false)
  await expect(decision(page)).toHaveCount(0)
  expect(await rows(page, 'deferred')).toHaveLength(0)
  await page.getByRole('radio', { name: 'Interactive Listening' }).press('Space')
  await seekBeforeFork(page)
  await expect(decision(page)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Listening path' })).toContainText('Timed out', { timeout: 7500 })
  await expect(page.getByRole('region', { name: 'Listening path' })).toContainText('Continued original')
  expect(await rows(page, 'sessions')).toHaveLength(1)
})

test('independent exploration opens from Home while preserving source version and original progress', async ({ page }) => {
  await openPlayer(page, 'Interactive Listening')
  await seekBeforeFork(page)
  await decision(page).getByRole('button', { name: 'Defer and continue' }).click()
  await page.getByRole('link', { name: 'Home', exact: true }).filter({ visible: true }).click()
  const deferred = page.getByRole('region', { name: 'Deferred exploration' })
  await expect(deferred.getByRole('button', { name: option.title.en, exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: /Open player.*Editorial review draft/ })).toBeVisible()
  await deferred.getByRole('button', { name: option.title.en, exact: true }).click()
  await expect(page).toHaveURL(/\/app\/player$/)
  await expect.poll(async () => (await audioState(page)).position).toBeGreaterThanOrEqual(option.startMs)
  const deferredRows = await rows<{ versionId: string; forkId: string; originSessionId: string }>(page, 'deferred')
  expect(deferredRows[0]).toMatchObject({ versionId: episodeDraft.reviewVersionId, forkId: fork.id })
  expect(await rows(page, 'sessions')).toHaveLength(2)
  const [checkpoint] = await rows<{ sessionId: string; positionMs: number }>(page, 'progress')
  expect(checkpoint.sessionId).toBe(deferredRows[0].originSessionId)
  expect(checkpoint.positionMs).toBeGreaterThanOrEqual(fork.atMs)
})

test('the Arabic review is labeled RTL and available only from the review origin', async ({ page }) => {
  await page.goto(details)
  await expect(page.getByRole('heading', { level: 1, name: /Editorial review draft/ })).toBeVisible()
  await page.getByRole('button', { name: 'التبديل إلى العربية' }).click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('heading', { level: 1, name: /مسودة للمراجعة/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'الاستماع التفاعلي', exact: true })).toBeVisible()
  await page.goto(`http://127.0.0.1:5173${details}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Episode 2 with Seif El-Din' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: /مسودة للمراجعة|Editorial review draft/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /الاستماع التفاعلي|Interactive Listening/ })).toHaveCount(0)
})
