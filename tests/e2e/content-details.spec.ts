import { expect, test, type Page } from '@playwright/test'

const episode = '/app/content/CC-WMEG-02'
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)

async function checkTextReflow(page: Page) {
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = '200%'
    await document.fonts.ready
  })
  try {
    expect(await noOverflow(page)).toBe(true)
  } finally {
    await page.evaluate(() => document.documentElement.style.removeProperty('font-size'))
  }
}

async function monitorAudio(page: Page) {
  await page.addInitScript(() => {
    const state = Object.assign(window, { detailsAudio: [] as HTMLAudioElement[] })
    window.Audio = new Proxy(window.Audio, {
      construct(target, args) {
        const audio = Reflect.construct(target, args) as HTMLAudioElement
        state.detailsAudio.push(audio)
        return audio
      },
    })
  })
  return () => page.evaluate(() => {
    const list = (window as Window & { detailsAudio?: HTMLAudioElement[] }).detailsAudio ?? []
    return { count: list.length, position: list[0]?.currentTime ?? 0, paused: list[0]?.paused ?? true }
  })
}

function readStore<T>(page: Page, name: 'sessions' | 'intervals' | 'balance') {
  return page.evaluate((store) => new Promise<T[]>((resolve, reject) => {
    const request = indexedDB.open('muftaraq')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction(store, 'readonly')
      const rows = tx.objectStore(store).getAll()
      rows.onsuccess = () => resolve(rows.result as T[])
      rows.onerror = () => reject(rows.error)
      tx.oncomplete = () => db.close()
    }
  }), name)
}

test('Arabic details display catalog metadata, handle missing content, and return to Home filters', async ({ page }) => {
  test.setTimeout(50000)
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/app/home')
  await page.getByRole('searchbox').fill('ويكيميديا')
  await page.getByRole('button', { name: 'الإعلام', exact: true }).click()
  await page.getByRole('region', { name: 'نتائج البحث' }).getByRole('link', { name: 'الحلقة الثانية مع سيف الدين' }).click()
  await expect(page).toHaveURL(new RegExp(`${episode}$`))
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.getByRole('heading', { level: 1, name: 'الحلقة الثانية مع سيف الدين' })).toBeVisible()
  await expect(page.locator('article header img')).toHaveAttribute('src', /open-knowledge\.webp/)
  await expect(page.getByText('العربية', { exact: true })).toBeVisible()
  const source = page.getByRole('region', { name: 'مرجع المصدر' })
  await expect(source.getByText('عنوان المصدر الأصلي')).toBeVisible()
  await expect(source.getByRole('link', { name: 'CC BY-SA 4.0' })).toHaveAttribute('href', /creativecommons\.org\/licenses\/by-sa\/4\.0/)
  await expect(source.getByRole('link', { name: 'افتح الملف الأصلي' })).toHaveAttribute('href', /commons\.wikimedia\.org/)
  await expect(page.getByText('تاريخ النشر الأصلي', { exact: true })).toHaveCount(0)
  expect(await noOverflow(page)).toBe(true)
  await checkTextReflow(page)

  const overview = page.getByRole('tab', { name: 'نظرة عامة' })
  const knowledge = page.getByRole('tab', { name: 'الموضوعات والمعرفة' })
  await overview.press('ArrowLeft')
  await expect(knowledge).toBeFocused()
  await expect(knowledge).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText(/لا توجد لهذا المحتوى مفاهيم/)).toBeVisible()
  await knowledge.press('End')
  await expect(page.getByRole('tab', { name: 'محتوى ذو صلة' })).toHaveAttribute('aria-selected', 'true')
  const related = page.getByRole('tabpanel', { name: 'محتوى ذو صلة' })
  await expect(related.getByText('من تصنيف مشترك')).toHaveCount(2)
  await expect(related.locator(`a[href="${episode}"]`)).toHaveCount(0)
  await page.getByRole('link', { name: 'العودة إلى الرئيسية' }).click()
  await expect.poll(() => new URL(page.url()).searchParams.get('category')).toBe('media')
  await expect(page.getByRole('searchbox')).toHaveValue('ويكيميديا')
  await expect(page.getByRole('button', { name: 'الإعلام', exact: true })).toHaveAttribute('aria-pressed', 'true')

  for (const missing of ['/app/content/EP-MISSING', '/app/content']) {
    await page.goto(missing, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'هذا المحتوى غير موجود' })).toBeVisible()
  }
})

test.describe('English Content Details', () => {
  test.use({ locale: 'en-US', colorScheme: 'dark' })

  test('unavailable and missing art states are honest and AI receives only an editable draft', async ({ page, context }) => {
    await page.goto('/app/content/EP-001?tab=knowledge')
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.getByRole('heading', { level: 1, name: 'How Does the Brain Learn?' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Listen', exact: true })).toBeDisabled()
    await expect(page.getByText('Free listening', { exact: true })).toHaveCount(0)
    await expect(page.getByText('There are no authored paths available to preview for this content.')).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Topics & Knowledge' })).toHaveAttribute('aria-selected', 'true')
    await page.getByRole('tab', { name: 'Topics & Knowledge' }).press('ArrowRight')
    const related = page.getByRole('tabpanel', { name: 'Related Content' })
    await expect(related.getByText('From the same program')).toBeVisible()
    await expect(related.getByRole('link', { name: 'Why Do We Forget?' })).toBeVisible()
    expect(await noOverflow(page)).toBe(true)

    await page.route((url) => url.pathname.endsWith('/open-knowledge.webp'), (route) => route.request().resourceType() === 'image' ? route.abort() : route.continue())
    await page.goto(`${episode}?tab=knowledge`)
    await expect(page.locator('article header > div[aria-hidden="true"] svg')).toBeVisible()
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.getByRole('button', { name: 'Copy details link' }).click()
    await expect(page.getByText('Page link copied.')).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(episode, page.url()).href)
    await page.getByRole('link', { name: /What background would help me understand/ }).click()
    const draft = page.getByRole('textbox', { name: 'Question draft' })
    await expect(draft).toHaveValue(/What background.*Episode 2 with Seif El-Din/)
    await expect(page.getByRole('link', { name: 'Episode 2 with Seif El-Din' })).toHaveAttribute('href', episode)
    expect(new URL(page.url()).searchParams.get('version')).toBe('CC-WMEG-02-v1')
    await draft.fill('What is open knowledge?')
    await expect(draft).toHaveValue('What is open knowledge?')
    await expect(page.getByRole('button', { name: /send/i })).toHaveCount(0)
  })

  test('opening details and changing tabs preserve the single player, resume, and replay history', async ({ page }) => {
    const audio = await monitorAudio(page)
    await page.goto(episode)
    await expect(page.getByRole('button', { name: 'Listen', exact: true })).toBeEnabled()
    expect(await audio()).toEqual({ count: 0, position: 0, paused: true })
    await page.getByRole('button', { name: 'Listen', exact: true }).click()
    await expect(page).toHaveURL(/\/app\/player$/)
    await expect.poll(async () => (await audio()).position).toBeGreaterThan(1)
    await page.goBack()
    await expect(page.getByRole('link', { name: 'Open player', exact: true })).toBeVisible()
    await page.getByRole('tab', { name: 'Topics & Knowledge' }).click()
    await page.getByRole('tab', { name: 'Related Content' }).click()
    expect((await audio()).paused).toBe(false)
    expect((await audio()).count).toBe(1)

    await page.getByRole('button', { name: 'Pause', exact: true }).click()
    const stopped = (await audio()).position
    const resume = page.getByRole('button', { name: /^Resume from/ })
    await expect(resume).toBeEnabled()
    const [original] = await readStore<{ id: string }>(page, 'sessions')
    await resume.click()
    await expect(page).toHaveURL(/\/app\/player$/)
    await expect.poll(async () => (await audio()).position).toBeGreaterThan(stopped)
    expect((await readStore<{ id: string }>(page, 'sessions')).map((session) => session.id)).toEqual([original.id])

    await page.goBack()
    await page.getByRole('button', { name: 'From the start', exact: true }).click()
    await expect(page).toHaveURL(/\/app\/player$/)
    expect((await audio()).position).toBeLessThan(stopped)
    await expect.poll(async () => (await readStore(page, 'sessions')).length).toBe(2)
    expect((await readStore<{ sessionId: string }>(page, 'intervals')).some((item) => item.sessionId === original.id)).toBe(true)
  })

  test('segment-only stops at its boundary and continue-from plays past the following boundary', async ({ page }) => {
    const audio = await monitorAudio(page)
    const cue = (seconds: number) => page.evaluate((seconds) => {
      const { detailsAudio } = window as Window & { detailsAudio?: HTMLAudioElement[] }
      if (detailsAudio?.[0]) detailsAudio[0].currentTime = seconds
    }, seconds)
    await page.goto(episode)
    await checkTextReflow(page)
    await page.getByRole('button', { name: 'Listen to this segment only: Meet Seif El-Din and how he started on Arabic Wikipedia', exact: true }).click()
    await expect(page).toHaveURL(/\/app\/player$/)
    await expect.poll(async () => (await audio()).position).toBeGreaterThan(0.25)
    await cue(299.65)
    await expect(page.getByText('The segment you chose has ended.')).toBeVisible()
    expect(await audio()).toMatchObject({ count: 1, paused: true })
    expect((await audio()).position).toBeCloseTo(300, 1)
    const intervals = await readStore<{ startMs: number; endMs: number }>(page, 'intervals')
    expect(intervals.length).toBeGreaterThan(0)
    expect(intervals.every((range) => range.endMs <= 300_000 && range.endMs - range.startMs < 10_000)).toBe(true)

    await page.goBack()
    await page.getByRole('button', { name: 'Continue the episode from the segment timestamp: Few Arabic contributors despite many Arabic speakers', exact: true }).click()
    await expect(page).toHaveURL(/\/app\/player$/)
    await expect.poll(async () => (await audio()).position).toBeGreaterThan(300)
    await cue(599.7)
    await expect.poll(async () => (await audio()).position).toBeGreaterThan(600)
    expect((await audio()).paused).toBe(false)
    expect((await audio()).count).toBe(1)
    const balance = await readStore<{ usedMs: number }>(page, 'balance')
    expect(balance[0].usedMs).toBeLessThan(15_000)
  })

  test('exhausted balance keeps listening and segment actions unavailable', async ({ page }) => {
    await page.goto('/app/home')
    await expect(page.getByRole('meter')).toBeVisible()
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('muftaraq')
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const date = new Date()
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
        const db = request.result
        const tx = db.transaction('balance', 'readwrite')
        tx.objectStore('balance').put({ date: key, usedMs: 30 * 60_000 })
        tx.oncomplete = () => { db.close(); resolve() }
        tx.onerror = () => reject(tx.error)
      }
    }))
    await page.goto(episode)
    await expect(page.getByText(/free listening time is used up/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Listen', exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Listen to this segment only: Meet Seif El-Din and how he started on Arabic Wikipedia' })).toBeDisabled()
  })
})
