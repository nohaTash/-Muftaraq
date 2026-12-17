import { expect, test, type Page } from '@playwright/test'

const hasOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)

test('Arabic discovery uses the catalog, combines filters, and preserves the query on return', async ({ page }) => {
  await page.goto('/app/home')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('heading', { level: 1, name: 'الرئيسية' })).toBeVisible()
  // Home opens with the episodes newest to MUFTARAQ, not a single featured episode.
  const recent = page.getByRole('region', { name: 'أُضيف حديثًا' })
  await expect(recent.getByRole('link', { name: 'الحلقة الثانية مع سيف الدين' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'تابع الاستماع' })).toHaveCount(0)
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '1800')
  expect(await hasOverflow(page)).toBe(false)

  const term = 'كَيْفَ يَتَعَلَّمُ الدِّمَاغ؟'
  const search = page.getByRole('searchbox', { name: 'ابحث في الحلقات والبرامج' })
  const results = page.getByRole('region', { name: 'نتائج البحث' })
  await search.fill(term)
  await expect(results.getByRole('link', { name: 'كيف يتعلم الدماغ؟', exact: true })).toBeVisible()
  const media = page.getByRole('button', { name: 'الإعلام', exact: true })
  await media.click()
  await expect(media).toHaveAttribute('aria-pressed', 'true')
  await expect(results.getByText('لا توجد حلقات مطابقة', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'الكل', exact: true }).click()
  await results.getByRole('link', { name: 'كيف يتعلم الدماغ؟', exact: true }).click()
  await expect(page).toHaveURL(/\/app\/content\/EP-001$/)
  await expect(page.getByRole('button', { name: 'استمع', exact: true })).toBeDisabled()
  await page.goBack()
  await expect(search).toHaveValue(term)
  await page.getByRole('button', { name: 'مسح البحث' }).press('Space')
  await expect(search).toHaveValue('')
  await expect(search).toBeFocused()
  await expect(recent.getByRole('link', { name: 'الحلقة الثانية مع سيف الدين' })).toHaveAttribute('href', '/app/content/CC-WMEG-02')
})

test.describe('English Home', () => {
  test.use({ locale: 'en-US', colorScheme: 'dark' })

  test('English discovery, keyboard controls, notifications, profile and editable AI draft', async ({ page }) => {
    await page.goto('/app/home')
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    const search = page.getByRole('searchbox', { name: 'Search episodes and programs' })
    const results = page.getByRole('region', { name: 'Search results' })
    await search.fill('Tahawulat')
    await expect(results.getByRole('link', { name: 'AI and the Future of Work', exact: true })).toBeVisible()
    await expect(results.getByRole('link', { name: 'City of Tomorrow', exact: true })).toBeVisible()
    await search.fill('memory formation')
    await expect(results.getByRole('link', { name: 'How Does the Brain Learn?', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).press('Space')
    await expect(search).toBeFocused()

    const bell = page.getByRole('button', { name: 'Notifications' })
    await bell.press('Enter')
    await expect(page.getByText('Notifications are unavailable in this version.')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(bell).toHaveAttribute('aria-expanded', 'false')
    expect(await hasOverflow(page)).toBe(false)

    await page.getByRole('link', { name: 'Open profile' }).click()
    await expect(page).toHaveURL(/\/app\/profile$/)
    await page.goBack()
    await page.getByRole('link', { name: 'How are sleep and memory connected?' }).click()
    await expect(page).toHaveURL(/\/app\/ai\?draft=/)
    const draft = page.getByRole('textbox', { name: 'Question draft' })
    await expect(draft).toHaveValue('How are sleep and memory connected?')
    await draft.fill('What affects memory?')
    await expect(draft).toHaveValue('What affects memory?')
    await expect(page.getByRole('button', { name: /send/i })).toHaveCount(0)
  })

  test('play from Recently added uses one audio element, persists progress, and resumes from Home', async ({ page }) => {
    await page.addInitScript(() => {
      const state = Object.assign(window, { auditAudio: [] as HTMLAudioElement[] })
      window.Audio = new Proxy(window.Audio, {
        construct(target, args) {
          const audio = Reflect.construct(target, args) as HTMLAudioElement
          state.auditAudio.push(audio)
          return audio
        },
      })
    })
    const audio = () => page.evaluate(() => {
      const list = (window as Window & { auditAudio?: HTMLAudioElement[] }).auditAudio ?? []
      return { count: list.length, time: list[0]?.currentTime ?? 0, paused: list[0]?.paused ?? true }
    })

    await page.goto('/app/home')
    const featured = page.getByRole('region', { name: 'Recently added' })
    await expect(featured.getByRole('link', { name: 'Episode 2 with Seif El-Din' })).toBeVisible()
    expect((await audio()).count).toBe(0)
    await featured.getByRole('button', { name: 'Listen: Episode 2 with Seif El-Din' }).click()
    await expect(page).toHaveURL(/\/app\/player$/)
    await expect.poll(async () => (await audio()).time).toBeGreaterThan(1)
    await page.goBack()
    const pause = page.getByRole('button', { name: 'Pause', exact: true })
    await expect(pause).toBeVisible()
    expect((await audio()).count).toBe(1)
    expect((await audio()).paused).toBe(false)
    expect(await hasOverflow(page)).toBe(false)
    await pause.click()
    const stoppedAt = (await audio()).time
    const resume = page.getByRole('button', { name: 'Resume listening: Episode 2 with Seif El-Din' })
    await expect(resume).toBeVisible()
    await expect.poll(async () => Number(await page.getByRole('meter').getAttribute('aria-valuenow'))).toBeLessThan(1800)
    await page.reload()
    await expect(resume).toBeVisible()
    expect((await audio()).paused).toBe(true)
    expect((await audio()).time).toBeCloseTo(stoppedAt, 0)
    await resume.click()
    await expect(page).toHaveURL(/\/app\/player$/)
    await expect.poll(async () => (await audio()).time).toBeGreaterThan(stoppedAt)
    expect((await audio()).count).toBe(1)
  })

  test('Home reads the new day’s stored balance before playing', async ({ page }) => {
    const day = new Date('2026-12-12T10:00:00Z')
    const next = new Date('2026-12-13T10:00:00Z')
    await page.clock.setFixedTime(day)
    await page.goto('/app/home')
    const meter = page.getByRole('meter')
    await expect(meter).toHaveAttribute('aria-valuenow', '1800')
    await page.evaluate((next) => new Promise<void>((resolve, reject) => {
      const date = new Date(next)
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      const request = indexedDB.open('muftaraq')
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        const tx = db.transaction('balance', 'readwrite')
        tx.objectStore('balance').put({ date: key, usedMs: 30 * 60_000 - 2000 })
        tx.oncomplete = () => { db.close(); resolve() }
        tx.onerror = () => reject(tx.error)
      }
    }), next.toISOString())
    await page.clock.setFixedTime(next)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(meter).toHaveAttribute('aria-valuenow', '2')
    await expect(page.getByText('Your daily listening balance is running low.')).toBeVisible()
    await page.getByRole('region', { name: 'Recently added' }).getByRole('button', { name: 'Listen: Episode 2 with Seif El-Din' }).click()
    await expect(page).toHaveURL(/\/app\/player$/)
    await expect(page.getByText(/free listening time is used up/)).toBeVisible()
    await page.goBack()
    await expect(meter).toHaveAttribute('aria-valuenow', '0')
    await expect(page.getByText(/free listening time is used up/)).toBeVisible()
  })
})
