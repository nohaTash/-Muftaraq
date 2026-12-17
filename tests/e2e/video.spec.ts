import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Video episodes (local only: third-party video with unconfirmed rights is git-ignored,
 * so this test skips on machines that don't have it).
 */
const ID = 'FNJAN-KAYF-TAFHAM-NAFSAK'
const present = existsSync(resolve(process.cwd(), `public/video/ingested/${ID}.mp4`))

test.describe('video episode', () => {
  test.use({ viewport: { width: 1280, height: 860 } })
  test.skip(!present, 'local-only video not present')

  test('plays as video in the player and keeps playing across navigation', async ({ page }) => {
    await page.goto(`/app/content/${ID}`)
    await page.getByRole('button', { name: 'استمع', exact: true }).click()
    await expect(page).toHaveURL(/\/app\/player$/)
    await expect(page.getByText(/حقوق الاستخدام غير مؤكدة/).first()).toBeVisible()
    const video = page.locator('main video')
    await expect(video).toHaveCount(1)
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.videoWidth)).toBe(1280)
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0.5)).toBe(true)
    expect(await page.evaluate(() => document.querySelectorAll('audio').length)).toBe(0) // one media element

    await page.getByRole('navigation', { name: 'التنقل الرئيسي' }).getByRole('link', { name: 'استكشاف' }).first().click()
    await expect(page).toHaveURL(/\/app\/explore$/)
    const t0 = await page.evaluate(() => document.querySelector('video')!.currentTime)
    await page.waitForTimeout(1500)
    const state = await page.evaluate(() => { const v = document.querySelector('video')!; return { paused: v.paused, t: v.currentTime, host: v.parentElement?.id } })
    expect(state).toMatchObject({ paused: false, host: 'mf-media-host' })
    expect(state.t).toBeGreaterThan(t0)

    await page.getByRole('link', { name: /افتح المشغّل/ }).click()
    await expect(page.locator('main video')).toHaveCount(1)
    expect(await page.evaluate(() => !document.querySelector('video')!.paused)).toBe(true)
  })

  test('interactive path draws the deeper-episode fork on the progress bar; normal path does not', async ({ page }) => {
    test.setTimeout(90_000) // long real video; several navigations
    const TARGET = 'ALHANOUF-SITT-SHAKHSIYAT-SAMMA'
    test.skip(!existsSync(resolve(process.cwd(), `public/video/ingested/${TARGET}.mp4`)), 'linked local-only video not present')
    await page.goto(`/app/content/${ID}`)
    const tabs = page.getByTestId('path-tabs')
    await expect(tabs.getByLabel('مسار عادي')).toBeChecked() // default: normal path
    await tabs.getByText('مسار تفاعلي').click()
    await page.getByRole('button', { name: 'استمع', exact: true }).click()
    await expect(page).toHaveURL(/\/app\/player$/)
    await expect(page.getByTestId('path-tabs').getByLabel('مسار تفاعلي')).toBeChecked()
    // Before the linked part: no fork yet.
    await expect(page.getByTestId('deep-fork')).toHaveCount(0)

    // Reaching the linked part: the fork appears ("your path forks here") without pausing anything.
    const section = page.locator('main').getByRole('button', { name: /التعامل مع الأشخاص المؤذين: تغيّرهم/ }).first()
    await expect(section).toBeVisible()
    await section.click()
    await expect.poll(() => page.evaluate(() => document.querySelector('video')!.currentTime)).toBeGreaterThan(4355)
    const toxic = page.getByTestId('deep-fork').filter({ hasText: '6 شخصيات سامة' })
    await expect(toxic).toHaveCount(1)
    await expect(page.getByTestId('deep-forks').getByText('من هنا يتفرّع طريقك')).toBeVisible()
    // A second local episode on the same theme forks from the same point: two branches, one node.
    if (existsSync(resolve(process.cwd(), 'public/video/ingested/SHAY-KAYF-TAQUL-LA.mp4'))) {
      await expect(page.getByTestId('deep-fork')).toHaveCount(2)
      await expect(page.getByTestId('deep-fork').filter({ hasText: 'كيف تقول لا' })).toContainText('إيقاف المؤذي عند حدّه')
      await expect(page.getByTestId('deep-forks').getByText('في أكثر من اتجاه')).toBeVisible()
    }

    // Normal path: the same bar with no forks.
    await page.getByTestId('path-tabs').getByText('مسار عادي').click()
    await expect(page.getByTestId('deep-fork')).toHaveCount(0)
    await page.getByTestId('path-tabs').getByText('مسار تفاعلي').click()

    // "Deferred path": kept for later, then listed in Deferred exploration on Home; watching from there opens the deeper episode.
    await toxic.click()
    await expect(page.getByRole('dialog').getByRole('button', { name: 'شاهد التعمّق' })).toBeVisible()
    await page.getByTestId('deep-later').click()
    await expect(page).toHaveURL(/\/app\/home$/)
    const later = page.getByTestId('later-dive')
    await expect(later).toContainText('التعامل مع الأشخاص المؤذين')
    await expect(later).toBeInViewport()
    await later.getByRole('button', { name: /شاهد التعمّق/ }).click()
    await expect(page.locator('#player-title')).toHaveText('6 شخصيات سامة: كيف نتعامل معها')
    await expect.poll(() => page.evaluate(() => decodeURIComponent(document.querySelector('video')!.currentSrc))).toContain(TARGET)

    // "Your path" on Home: only the move actually taken, as one journey — origin, the fork, the destination.
    await page.getByRole('navigation', { name: 'التنقل الرئيسي' }).getByRole('link', { name: 'الرئيسية' }).first().click()
    const journey = page.getByTestId('path-journey')
    await expect(journey).toHaveCount(1)
    await expect(journey.getByTestId('path-stop')).toHaveCount(2)
    await expect(journey.getByTestId('path-stop').first()).toContainText('كيف تفهم نفسك')
    await expect(journey.getByTestId('path-stop').last()).toContainText('تفرّعت عند')
    await expect(journey.getByTestId('path-stop').last()).toContainText('6 شخصيات سامة')
  })
})
