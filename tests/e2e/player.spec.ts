import { expect, test, type Page } from '@playwright/test'

/** Reads a whole IndexedDB store from the page. */
const readStore = (page: Page, store: string) =>
  page.evaluate(
    (name) =>
      new Promise<unknown[]>((resolve, reject) => {
        const open = indexedDB.open('muftaraq')
        open.onsuccess = () => {
          const req = open.result.transaction(name, 'readonly').objectStore(name).getAll()
          req.onsuccess = () => resolve(req.result)
          req.onerror = () => reject(req.error)
        }
        open.onerror = () => reject(open.error)
      }),
    store,
  )

const clock = (page: Page) => page.getByRole('slider', { name: 'موضع التشغيل' })
const positionSec = async (page: Page) => Number(await clock(page).inputValue()) / 1000
type MediaAudit = Window & { playbackProbe?: { element: HTMLAudioElement; seek?: { from: number; to: number } } }
const nativePosition = (page: Page) => page.evaluate(() => {
  const audio = (window as MediaAudit).playbackProbe?.element
  return audio && !audio.paused && !audio.seeking && audio.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA ? audio.currentTime : 0
})

test.describe('Phase 02 — global player (Free Listening)', () => {
  test.use({ viewport: { width: 1280, height: 860 } })

  test('play, continuity across navigation, seek is not listening, resume after reload', async ({ page }) => {
    await page.addInitScript(() => {
      const currentTime = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime')!
      window.Audio = new Proxy(window.Audio, { construct(target, args) {
        const element = Reflect.construct(target, args) as HTMLAudioElement
        const probe: NonNullable<MediaAudit['playbackProbe']> = { element }
        const audit = window as MediaAudit
        audit.playbackProbe = probe
        Object.defineProperty(element, 'currentTime', {
          get: () => currentTime.get!.call(element),
          set(to: number) {
            const from = currentTime.get!.call(element)
            if (to - from > 10) probe.seek = { from, to }
            currentTime.set!.call(element, to)
          },
        })
        return element
      } })
    })
    await page.goto('/app/content/CC-WMEG-02')
    await expect(page.getByRole('heading', { name: 'مرجع المصدر' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'CC BY-SA 4.0' })).toHaveAttribute('href', /creativecommons\.org\/licenses\/by-sa\/4\.0/)
    await page.getByRole('button', { name: 'استمع', exact: true }).click()

    await expect(page).toHaveURL(/\/app\/player$/)
    await expect(page.getByRole('button', { name: 'إيقاف مؤقت' })).toBeVisible()
    await expect.poll(() => nativePosition(page)).toBeGreaterThan(1)
    await expect.poll(() => positionSec(page)).toBeGreaterThan(1)

    // AT-01: navigate away — mini player appears and audio keeps playing
    await page.getByRole('link', { name: 'استكشاف' }).first().click()
    const mini = page.getByRole('link', { name: /افتح المشغّل/ })
    await expect(mini).toBeVisible()
    await expect.poll(() => nativePosition(page)).toBeGreaterThan(3)
    await mini.click()
    await expect.poll(() => positionSec(page)).toBeGreaterThan(3)

    // Skip +15 s: the jumped-over range must not be recorded as heard
    await page.getByRole('button', { name: 'تقديم 15 ثانية' }).click()
    const seek = await page.evaluate(() => (window as MediaAudit).playbackProbe?.seek)
    expect(seek).toBeDefined()
    expect(seek!.to - seek!.from).toBeCloseTo(15, 1)
    await expect.poll(() => nativePosition(page)).toBeGreaterThan(seek!.to + 1.25)
    await page.getByRole('button', { name: 'إيقاف مؤقت' }).click()
    await expect(page.getByRole('button', { name: 'تشغيل', exact: true })).toBeVisible()
    await expect.poll(async () => (await readStore(page, 'intervals')).length).toBeGreaterThanOrEqual(2)
    const intervals = (await readStore(page, 'intervals')) as { startMs: number; endMs: number }[]
    // Allow sub-tick accounting around the measured native seek setter.
    const skippedFrom = (seek!.from + .1) * 1000
    const skippedTo = (seek!.to - .1) * 1000
    for (const i of intervals) expect(i.startMs >= skippedTo || i.endMs <= skippedFrom).toBe(true)

    // Usage counted wall-clock playing time (~5 s), not the 15 s jump
    const readBalance = async () => (await readStore(page, 'balance') as { usedMs: number }[])[0]?.usedMs ?? 0
    await expect.poll(readBalance).toBeGreaterThan(3000)
    const balance = await readBalance()
    expect(balance).toBeLessThan(12000)

    // Resume restores position after reload
    const pausedAt = await positionSec(page)
    await page.goto('/app/content/CC-WMEG-02')
    // After a reload the mini player is restored (paused, no autoplay)
    await expect(page.getByRole('link', { name: /افتح المشغّل/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'تشغيل', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: /تابع من/ })).toBeVisible()
    await page.getByRole('button', { name: /تابع من/ }).click()
    await expect(page).toHaveURL(/\/app\/player$/)
    expect(Math.abs((await positionSec(page)) - pausedAt)).toBeLessThan(2)
  })

  test('speed changes and Studio pauses personal playback', async ({ page }) => {
    await page.addInitScript(() => {
      const monitor = Object.assign(window, { testedAudio: null as HTMLAudioElement | null })
      window.Audio = new Proxy(window.Audio, { construct(target, args) {
        const element = Reflect.construct(target, args) as HTMLAudioElement
        monitor.testedAudio = element
        return element
      } })
    })
    await page.goto('/app/content/CC-WMEG-02')
    await page.getByRole('button', { name: 'استمع', exact: true }).click()
    await expect(page.getByRole('button', { name: 'إيقاف مؤقت' })).toBeVisible()
    await page.getByText(/^\W*2×\W*$/).click()
    const a = await positionSec(page)
    await expect.poll(() => page.evaluate(() =>
      (window as Window & { testedAudio?: HTMLAudioElement }).testedAudio?.playbackRate)).toBe(2)
    await expect.poll(async () => (await positionSec(page)) - a).toBeGreaterThan(3)

    // In-app navigation (no reload): App → Profile → Studio
    await page.getByRole('link', { name: 'الملف الشخصي' }).first().click()
    await page.getByRole('link', { name: 'افتح الاستوديو' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'نظرة عامة' })).toBeVisible()
    // The Studio leads back to the shared home page, which leads into the app.
    await page.getByRole('link', { name: 'الصفحة الرئيسية لمُفترق' }).first().click()
    await page.getByRole('link', { name: /ادخل إلى التطبيق/ }).first().click()
    await expect(page.getByRole('link', { name: /افتح المشغّل/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'تشغيل', exact: true })).toBeVisible()
  })

  test('daily allowance stops playback when exhausted (AT-21 basis)', async ({ page }) => {
    await page.goto('/app/home')
    await expect(page.getByRole('heading', { level: 1, name: 'الرئيسية' })).toBeVisible()
    await expect(page.getByText('المتبقي من رصيد اليوم')).toBeVisible() // app has opened its DB
    // Pre-fill today's usage to 29:58 of the 30-minute free allowance.
    await page.evaluate(() => {
      const d = new Date()
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      return new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('muftaraq')
        open.onsuccess = () => {
          const tx = open.result.transaction('balance', 'readwrite')
          tx.objectStore('balance').put({ date: key, usedMs: 30 * 60_000 - 2000 })
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        }
        open.onerror = () => reject(open.error)
      })
    })
    await page.goto('/app/content/CC-WMEG-02')
    await page.getByRole('button', { name: /استمع|تابع من/ }).first().click()
    await expect(page.getByText('انتهى رصيد الاستماع المجاني لليوم')).toBeVisible({ timeout: 8000 })
    await expect(page.getByRole('button', { name: 'تشغيل', exact: true })).toBeVisible()
  })

  test('replaying a completed episode creates a different listening session', async ({ page }) => {
    await page.goto('/app/content/CC-WMEG-02')
    await page.getByRole('button', { name: 'استمع', exact: true }).click()
    await expect(page.getByRole('button', { name: 'إيقاف مؤقت' })).toBeVisible()
    await clock(page).press('End')
    const sessions = async () => (await readStore(page, 'sessions')) as { id: string; completedAt: string | null }[]
    await expect.poll(async () => (await sessions()).some((session) => session.completedAt)).toBe(true)
    await page.getByRole('button', { name: 'تشغيل', exact: true }).click()
    await expect(page.getByRole('button', { name: 'إيقاف مؤقت' })).toBeVisible()
    await expect.poll(async () => (await sessions()).length).toBe(2)
    expect((await sessions()).filter((session) => session.completedAt)).toHaveLength(1)
  })
})
