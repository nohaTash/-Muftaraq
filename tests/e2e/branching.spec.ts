import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { branchingFixture } from '../fixtures/branching'

/** Serve synthetic test signals only through Playwright interception. No public asset exists. */
function wav(seconds: number, frequency: number) {
  const sampleRate = 8000
  const count = seconds * sampleRate
  const data = Buffer.alloc(44 + count * 2)
  data.write('RIFF', 0)
  data.writeUInt32LE(data.length - 8, 4)
  data.write('WAVEfmt ', 8)
  data.writeUInt32LE(16, 16)
  data.writeUInt16LE(1, 20)
  data.writeUInt16LE(1, 22)
  data.writeUInt32LE(sampleRate, 24)
  data.writeUInt32LE(sampleRate * 2, 28)
  data.writeUInt16LE(2, 32)
  data.writeUInt16LE(16, 34)
  data.write('data', 36)
  data.writeUInt32LE(count * 2, 40)
  for (let i = 0; i < count; i++) data.writeInt16LE(Math.round(800 * Math.sin(i * frequency * Math.PI * 2 / sampleRate)), 44 + i * 2)
  return data
}

const signals = { original: wav(13, 220), clips: wav(7, 330) }
const { content } = branchingFixture()
const fixturePath = `/app/content/${content.id}`

async function installFixture(page: Page) {
  await page.route((url) => url.pathname.endsWith('/src/data/seed/catalog.ts'), async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: `${await response.text()}\nseedContents.push(${JSON.stringify(content)});\n` })
  })
  await page.route('**/test-branch-audio/*.wav', (route) => {
    const body = new URL(route.request().url()).pathname.endsWith('original.wav') ? signals.original : signals.clips
    const headers = { 'content-type': 'audio/wav', 'accept-ranges': 'bytes' }
    const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range ?? '')
    if (!range) return route.fulfill({ status: 200, headers, body })
    const from = Number(range[1])
    if (from >= body.length) return route.fulfill({ status: 416, headers: { ...headers, 'content-range': `bytes */${body.length}` } })
    const to = range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1
    return route.fulfill({ status: 206, headers: { ...headers, 'content-range': `bytes ${from}-${to}/${body.length}` }, body: body.subarray(from, to + 1) })
  })
  await page.addInitScript(() => {
    const state = Object.assign(window, { branchAudio: [] as HTMLAudioElement[] })
    window.Audio = new Proxy(window.Audio, {
      construct(target, args) {
        const audio = Reflect.construct(target, args) as HTMLAudioElement
        state.branchAudio.push(audio)
        return audio
      },
    })
  })
}

function sound(page: Page) {
  return page.evaluate(() => {
    const audio = (window as Window & { branchAudio?: HTMLAudioElement[] }).branchAudio ?? []
    return { count: audio.length, time: audio[0]?.currentTime ?? 0, paused: audio[0]?.paused ?? true, src: audio[0]?.src ?? '' }
  })
}

async function read<T>(page: Page, store: string) {
  return page.evaluate((name) => new Promise<T[]>((resolve, reject) => {
    const req = indexedDB.open('muftaraq')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result
      const tx = db.transaction(name, 'readonly')
      const rows = tx.objectStore(name).getAll()
      rows.onsuccess = () => resolve(rows.result)
      rows.onerror = () => reject(rows.error)
      tx.oncomplete = () => db.close()
    }
  }), store)
}

const decision = (page: Page) => page.getByRole('region', { name: 'Choose your path' })

async function capture(page: Page, info: TestInfo, name: string) {
  if (!process.env.MUFTARAQ_CAPTURE) return
  const dir = resolve('preview.local/app-03')
  await mkdir(dir, { recursive: true })
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await page.screenshot({ path: resolve(dir, `synthetic-${name}-${info.project.name}.png`), fullPage: true, animations: 'disabled' })
}

async function startInteractive(page: Page) {
  await page.goto(fixturePath)
  await page.getByRole('button', { name: 'Interactive Listening', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Synthetic branching fixture', level: 1 })).toBeVisible()
  await expect(decision(page)).toBeVisible()
}

test.use({ locale: 'en-US', reducedMotion: 'reduce' })

test('normal catalog exposes only real free listening and no synthetic audio', async ({ page }) => {
  await page.goto('/app/home')
  await expect(page.getByText('Synthetic branching fixture')).toHaveCount(0)
  await page.goto('/app/content/CC-WMEG-02')
  await expect(page.getByRole('button', { name: 'Interactive Listening' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  await expect(page.getByText('Interactive paths are unavailable for this recording.')).toBeVisible()
  await expect(decision(page)).toHaveCount(0)
})

test.describe('isolated synthetic APP-03', () => {
  test.beforeEach(async ({ page }) => { await installFixture(page) })

  test('Free crosses forks uninterrupted, skipping does not trigger a fork, and mode preserves session', async ({ page }) => {
    await page.goto(fixturePath)
    await page.getByRole('button', { name: 'Listen', exact: true }).click()
    await expect.poll(async () => (await sound(page)).time, { timeout: 12000 }).toBeGreaterThan(1.55)
    expect((await sound(page)).paused).toBe(false)
    await expect(decision(page)).toHaveCount(0)
    expect(await read(page, 'deferred')).toHaveLength(0)
    // Pause below the second fork so a delayed keypress cannot meet it through normal playback.
    await page.getByRole('button', { name: 'Pause', exact: true }).click()
    await page.getByRole('slider').fill('2000')
    await page.getByRole('slider').press('Tab')
    await expect.poll(async () => (await sound(page)).time).toBe(2)
    await page.getByRole('radio', { name: 'Interactive Listening' }).press('Space')
    expect((await sound(page)).paused).toBe(true)
    await page.getByRole('slider').focus()
    await page.getByRole('slider').press('End')
    await expect(page.getByText('Episode finished. You can listen again from the start.')).toBeVisible()
    await expect(decision(page)).toHaveCount(0)
    expect(await read(page, 'sessions')).toHaveLength(1)
    expect(await read(page, 'deferred')).toHaveLength(0)
    const intervals = await read<{ startMs: number; endMs: number }>(page, 'intervals')
    expect(intervals.every((interval) => interval.endMs - interval.startMs < 5000)).toBe(true)
  })

  test('pauses at the fork, follows two clips and returns to the authored anchor on one audio', async ({ page }, info) => {
    await startInteractive(page)
    expect(await sound(page)).toMatchObject({ paused: true, count: 1 })
    await expect(decision(page).getByRole('timer')).toContainText('15')
    await expect.poll(async () => (await read(page, 'balance')).length).toBe(1)
    const balanceAtWait = await read<{ usedMs: number }>(page, 'balance')
    await page.waitForTimeout(500)
    expect(await read(page, 'balance')).toEqual(balanceAtWait)
    await page.getByRole('link', { name: 'Explore', exact: true }).filter({ visible: true }).click()
    await expect(page.getByRole('link', { name: /Path decision pending/ })).toBeVisible()
    await capture(page, info, 'mini-pending')
    await page.getByRole('link', { name: /Path decision pending/ }).click()
    await decision(page).getByRole('button', { name: 'Synthetic return option', exact: true }).press('Enter')
    await expect.poll(async () => (await sound(page)).src).toContain('clips.wav')
    await expect(page.getByText('Synthetic clip r2', { exact: false }).first()).toBeVisible()
    await expect.poll(async () => (await sound(page)).src).toContain('original.wav')
    const returned = await sound(page)
    expect(returned.time).toBeGreaterThanOrEqual(3.3)
    expect(returned.count).toBe(1)
    expect(await read(page, 'sessions')).toHaveLength(1)
    const stored = await read<{ branch?: unknown }>(page, 'intervals')
    expect(stored.every((interval) => !interval.branch)).toBe(true)
    await expect(page.getByRole('region', { name: 'Listening path' })).toContainText('Manual decision')
  })

  test('explicit defer is visible on Home, independent exploration completes, and dismissal sticks', async ({ page }, info) => {
    await startInteractive(page)
    await decision(page).getByRole('button', { name: 'Defer and continue' }).click()
    await page.getByRole('link', { name: 'Home', exact: true }).filter({ visible: true }).click()
    const deferred = page.getByRole('region', { name: 'Deferred exploration' })
    await expect(deferred.getByRole('button', { name: 'Synthetic divergent option' })).toBeVisible()
    await capture(page, info, 'home-deferred')
    await deferred.getByRole('button', { name: 'Synthetic divergent option' }).click()
    await expect(page).toHaveURL(/\/app\/player$/)
    await expect(page.getByText('Selected path finished').first()).toBeVisible()
    expect(await sound(page)).toMatchObject({ count: 1, paused: true })
    await expect(page.getByText('Exploration completed')).toBeVisible()
    await capture(page, info, 'divergent-ended')
    await page.getByRole('button', { name: 'Dismiss from deferred exploration' }).click()
    await expect(page.getByText('No deferred paths are available.')).toBeVisible()
    await page.reload()
    expect((await read<{ dismissed: boolean }>(page, 'deferred'))[0].dismissed).toBe(true)
  })

  test('switching mode cancels a pending fork without autoplay, then returns at the safe anchor after a branch clip', async ({ page }) => {
    await startInteractive(page)
    await page.getByRole('radio', { name: 'Free Listening' }).press('Space')
    await expect(decision(page)).toHaveCount(0)
    expect((await sound(page)).paused).toBe(true)
    expect(await read(page, 'deferred')).toHaveLength(0)
    await page.getByRole('radio', { name: 'Interactive Listening' }).press('Space')
    expect((await sound(page)).paused).toBe(true)
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect(decision(page)).toContainText('Second synthetic decision', { timeout: 8000 })
    await decision(page).getByRole('button', { name: 'Second synthetic return' }).click()
    await page.getByRole('radio', { name: 'Free Listening' }).press('Space')
    await expect.poll(async () => (await sound(page)).time).toBeGreaterThanOrEqual(9)
    expect((await sound(page)).src).toContain('original.wav')
    expect(await read(page, 'sessions')).toHaveLength(1)
  })

  test('opt-in restores a paused pending timer, uses its authored default and persists one decision', async ({ page }) => {
    await startInteractive(page)
    await page.getByText('Branching settings', { exact: true }).click()
    await page.getByRole('checkbox', { name: 'Remember this session’s path on this device' }).check()
    await expect.poll(async () => (await read(page, 'branchCheckpoints')).length).toBe(1)
    await page.reload()
    await expect(decision(page)).toBeVisible()
    await expect(decision(page).getByRole('button', { name: 'Resume decision timer' })).toBeVisible()
    const countdown = await decision(page).getByRole('timer').innerText()
    await page.waitForTimeout(400)
    expect((await sound(page)).paused).toBe(true)
    await expect(decision(page).getByRole('timer')).toHaveText(countdown)
    await page.clock.install()
    await decision(page).getByRole('button', { name: 'Resume decision timer' }).click()
    await page.clock.runFor(16_000)
    await expect(page.getByRole('region', { name: 'Listening path' })).toContainText('Timed out')
    await expect.poll(async () => {
      const records = await read<{ branch: { decisions: unknown[] } }>(page, 'branchCheckpoints')
      return records[0]?.branch.decisions.length ?? 0
    }).toBe(1)
    expect(await read(page, 'deferred')).toHaveLength(0)
  })

  test('an opted-in active path reopens paused, keeps its clip and still uses the same session', async ({ page }, info) => {
    await startInteractive(page)
    await page.getByText('Branching settings', { exact: true }).click()
    await page.getByRole('checkbox', { name: 'Remember this session’s path on this device' }).check()
    await decision(page).getByRole('button', { name: 'Synthetic return option' }).click()
    await expect.poll(async () => (await sound(page)).src).toContain('clips.wav')
    await page.getByRole('button', { name: 'Pause', exact: true }).click()
    await capture(page, info, 'active-path')
    await expect.poll(async () => (await read<{ branch: { active: unknown } }>(page, 'branchCheckpoints'))[0]?.branch.active).toBeTruthy()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Synthetic branching fixture' })).toBeVisible()
    expect(await sound(page)).toMatchObject({ count: 1, paused: true })
    expect((await sound(page)).src).toContain('clips.wav')
    expect(await read(page, 'sessions')).toHaveLength(1)
  })

  test('Free only defers actual crossings after session opt-in', async ({ page }) => {
    await page.goto(fixturePath)
    await page.getByRole('button', { name: 'Listen', exact: true }).click()
    await page.getByRole('button', { name: 'Pause', exact: true }).click()
    await page.getByText('Branching settings', { exact: true }).click()
    await page.getByRole('checkbox', { name: 'Automatically defer eligible options in this session' }).check()
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect.poll(async () => (await read<{ origin: string }>(page, 'deferred'))[0]?.origin).toBe('automatic')
    expect((await sound(page)).paused).toBe(false)
    await expect(decision(page)).toHaveCount(0)
    await page.getByRole('slider').press('End')
    await expect(page.getByText('Episode finished. You can listen again from the start.')).toBeVisible()
    expect(await read(page, 'deferred')).toHaveLength(1)
  })

  test('quota exhaustion during a branch maintains its session and position', async ({ page }, info) => {
    await startInteractive(page)
    // Set the remaining allowance after reaching the fork to isolate exhaustion inside the clip.
    await expect.poll(async () => (await read(page, 'balance')).length).toBe(1)
    await page.evaluate(async (enginePath) => {
      await new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('muftaraq')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const db = open.result
          const tx = db.transaction('balance', 'readwrite')
          const d = new Date()
          const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          tx.objectStore('balance').put({ date, usedMs: 30 * 60_000 - 900 })
          tx.oncomplete = () => { db.close(); resolve() }
          tx.onerror = () => { db.close(); reject(tx.error) }
        }
      })
      const { audioEngine } = await import(enginePath)
      await audioEngine.refreshBalance(true)
    }, '/src/features/player/audioEngine.ts')
    await decision(page).getByRole('button', { name: 'Synthetic return option' }).click()
    await expect(page.getByText('Today’s free listening time is used up.', { exact: false }).first()).toBeVisible()
    expect(await sound(page)).toMatchObject({ count: 1, paused: true })
    expect((await sound(page)).src).toContain('clips.wav')
    expect((await sound(page)).time).toBeGreaterThan(0)
    expect((await sound(page)).time).toBeLessThan(1.45)
    expect(await read(page, 'sessions')).toHaveLength(1)
    await capture(page, info, 'quota-exhausted')
  })

  test('Arabic decision remains usable at 200 percent and supports keyboard selection with timer Off', async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
    await page.addInitScript(() => localStorage.setItem('muftaraq:preferences', JSON.stringify({ version: 1, state: { locale: 'ar', theme: 'system', decisionSeconds: null } })))
    await page.goto(fixturePath)
    await page.getByRole('button', { name: 'الاستماع التفاعلي', exact: true }).click()
    const pending = page.getByRole('region', { name: 'اختر مسارك' })
    await expect(pending).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(pending.getByText('المؤقت متوقف')).toBeVisible()
    await expect(pending.getByRole('timer')).toHaveCount(0)
    await capture(page, info, 'pending')
    await page.evaluate(() => document.documentElement.style.fontSize = '200%')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await pending.getByRole('button', { name: 'تابع الحلقة الأصلية' }).press('Enter')
    await expect(pending).toHaveCount(0)
  })
})
