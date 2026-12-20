import { expect, test, type Page } from '@playwright/test'
import { firstId, mediaPath, originId, secondId } from './video-scenario'

const decision = (page: Page) => page.getByRole('region', { name: 'Choose your path' })
const video = (page: Page) => page.locator('main video')
const currentTime = (page: Page) => video(page).evaluate((element) => (element as HTMLVideoElement).currentTime)

async function openOrigin(page: Page, mode: 'Listen' | 'Interactive Listening') {
  await page.goto(`/app/content/${originId}`)
  await expect(page.getByRole('heading', { name: 'Fixture Axis 14 origin' })).toBeVisible()
  await page.getByRole('button', { name: mode, exact: true }).click()
  await expect(page).toHaveURL(/\/app\/player$/)
  await expect(video(page)).toBeVisible()
  await expect.poll(() => currentTime(page)).toBeGreaterThan(.25)
}

async function approachDecision(page: Page) {
  const range = page.getByRole('slider', { name: 'Playback position' })
  await range.focus()
  await range.fill('5000')
  await range.press('Tab')
}

for (const viewport of [{ width: 1280, height: 850 }, { width: 390, height: 844 }]) {
  test(`Axis 14 decision and native destination playback at ${viewport.width}px`, async ({ page }, info) => {
    await page.setViewportSize(viewport)
    await openOrigin(page, 'Listen')
    await approachDecision(page)
    await expect.poll(() => currentTime(page)).toBeGreaterThan(6.8)
    await expect(decision(page)).toHaveCount(0)
    await page.getByRole('radio', { name: 'Interactive Listening' }).press('Space')
    await approachDecision(page)
    await expect(decision(page)).toBeVisible()
    await expect(decision(page)).toContainText('Axis 14 fixture chapter')
    await expect(decision(page).getByRole('timer')).toBeVisible()
    expect(await currentTime(page)).toBeCloseTo(6.8, 1)
    const first = decision(page).getByRole('button', { name: 'Fixture first destination' })
    const second = decision(page).getByRole('button', { name: 'Fixture second destination' })
    await expect(first).toBeVisible()
    await expect(second).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await decision(page).screenshot({ path: info.outputPath('axis-14-decision.png') })
    const desktop = viewport.width === 1280
    const target = desktop ? firstId : secondId
    const start = desktop ? 2 : 4
    const response = page.waitForResponse((r) => new URL(r.url()).pathname === mediaPath(target) && r.status() === 206)
    await (desktop ? first : second).click()
    expect((await response).headers()['content-range']).toMatch(/^bytes /)
    await expect.poll(() => currentTime(page)).toBeGreaterThan(start)
    await page.getByRole('button', { name: 'Pause', exact: true }).click()
    const pauseAt = await currentTime(page)
    await expect.poll(() => video(page).evaluate((element) => (element as HTMLVideoElement).paused)).toBe(true)
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect.poll(() => currentTime(page)).toBeGreaterThan(pauseAt + .2)
    await page.getByRole('link', { name: 'Explore', exact: true }).filter({ visible: true }).click()
    const hidden = page.locator('#mf-media-host video')
    const away = await hidden.evaluate((element) => (element as HTMLVideoElement).currentTime)
    await expect.poll(() => hidden.evaluate((element) => (element as HTMLVideoElement).currentTime)).toBeGreaterThan(away + .2)
    await page.getByRole('link', { name: /Open player/ }).click()
    await expect(video(page)).toBeVisible()
    await page.screenshot({ path: info.outputPath('destination-player.png'), fullPage: true })
  })
}

test('both Axis 14 options persist as deferred and start independently from their destination cues', async ({ page }, info) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('muftaraq:preferences')) localStorage.setItem('muftaraq:preferences', JSON.stringify({ version: 1,
      state: { listeningHistory: true, decisionSeconds: null, locale: 'en' } }))
  })
  await openOrigin(page, 'Interactive Listening')
  await approachDecision(page)
  await expect(decision(page)).toBeVisible()
  await decision(page).getByRole('button', { name: 'Defer and continue' }).click()
  await page.getByRole('link', { name: 'Summary of this journey' }).click()
  const heard = page.getByTestId('session-media-evidence')
  await expect(heard).toHaveCount(1)
  await expect(heard).toContainText(`MA-${originId}`)
  const openDeferred = async () => {
    await page.goto('/app/knowledge?tab=deferred')
    const panel = page.getByRole('tabpanel', { name: 'Deferred Exploration' })
    await expect(panel.getByRole('button', { name: 'Fixture first destination', exact: true })).toBeVisible()
    return panel
  }
  let panel = await openDeferred()
  await expect(panel.getByRole('button', { name: 'Fixture second destination', exact: true })).toBeVisible()
  await page.screenshot({ path: info.outputPath('axis-14-deferred.png'), fullPage: true })
  await panel.getByRole('button', { name: 'Fixture first destination', exact: true }).click()
  await expect.poll(() => currentTime(page)).toBeGreaterThan(2.35)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('link', { name: 'My Knowledge', exact: true }).filter({ visible: true }).first().click()
  await page.getByRole('tab', { name: 'Deferred Exploration', exact: true }).click()
  await expect(page.getByRole('tabpanel', { name: 'Deferred Exploration' })).toContainText('Partially explored')
  panel = await openDeferred()
  await expect(panel).toContainText('Partially explored')
  const readGroup = () => page.evaluate(async ({ modulePath, contentId }) => {
    const { deferredRepository } = await import(modulePath)
    return (await deferredRepository.list()).find((record: { contentId: string }) => record.contentId === contentId)
  }, { modulePath: '/src/services/repositories/branchingRepository.ts', contentId: originId })
  const checkpoint = await readGroup()
  expect(checkpoint.options[0].positionMs).toBeGreaterThan(2000)
  await panel.getByRole('button', { name: 'Dismiss', exact: false }).click()
  await expect(panel).toContainText('Decision group dismissed.')
  await page.reload()
  await expect(panel.getByRole('button', { name: 'Fixture first destination', exact: true })).toHaveCount(0)
  await panel.getByText('Dismissed explorations (1)', { exact: true }).click()
  await panel.getByRole('button', { name: 'Restore decision group' }).click()
  await expect(panel).toContainText('Decision group restored with its saved progress.')
  await expect(panel).toContainText('Partially explored')
  expect(await readGroup()).toEqual(checkpoint)
  await page.screenshot({ path: info.outputPath('restored-decision.png') })
  await panel.getByRole('button', { name: 'Fixture second destination', exact: true }).click()
  await expect.poll(() => currentTime(page)).toBeGreaterThan(4)
  await expect.poll(() => video(page).evaluate((element) => (element as HTMLVideoElement).currentSrc)).toContain(mediaPath(secondId))
})
