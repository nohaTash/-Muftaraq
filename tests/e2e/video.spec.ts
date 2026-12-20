import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import type { Content } from '../../src/types/media'
import type { BranchGraph } from '../../src/types/branching'

const origin = 'FNJAN-KAYF-TAFHAM-NAFSAK'
const destinations = ['ALHANOUF-SITT-SHAKHSIYAT-SAMMA', 'SHAY-KAYF-TAQUL-LA']
const present = (id: string) => existsSync(`public/video/ingested/${id}.mp4`)

test.use({ baseURL: 'http://127.0.0.1:5175', viewport: { width: 1280, height: 860 }, locale: 'en-US' })
test.skip(!present(origin), 'The original local review video is unavailable')

test('local review video plays and continues while navigating away from its surface', async ({ page }) => {
  await page.goto(`/app/content/${origin}`)
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  await expect(page).toHaveURL(/\/app\/player$/)
  const video = page.locator('main video')
  await expect(video).toHaveCount(1)
  await expect.poll(() => video.evaluate((media: HTMLVideoElement) => media.videoWidth)).toBe(1280)
  await expect.poll(() => video.evaluate((media: HTMLVideoElement) => !media.paused && media.currentTime > .5)).toBe(true)
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Explore' }).filter({ visible: true }).click()
  const offscreen = page.locator('#mf-media-host video')
  const before = await offscreen.evaluate((media: HTMLVideoElement) => media.currentTime)
  await expect.poll(() => offscreen.evaluate((media: HTMLVideoElement) => media.currentTime)).toBeGreaterThan(before + .3)
  await page.getByRole('link', { name: /Open player/ }).click()
  await expect(video).toHaveCount(1)
  await expect.poll(() => video.evaluate((media: HTMLVideoElement) => media.paused)).toBe(false)
})

test('both authored axis-14 destinations share a decision and remain available for independent deferred exploration', async ({ page }) => {
  test.skip(destinations.some((id) => !present(id)), 'Both real destination files are required for axis-14 verification')
  test.setTimeout(90000)
  await page.goto(`/app/content/${origin}`)
  const data: { graph?: BranchGraph; content?: Content } = await page.evaluate(async ({ catalog, engine, id }) => {
    const { catalogRepository } = await import(catalog)
    const { getBranchGraph } = await import(engine)
    const content = catalogRepository.getContent(id)
    return { content, graph: getBranchGraph(content) }
  }, { catalog: '/src/services/repositories/catalogRepository.ts', engine: '/src/features/branching/branchingEngine.ts', id: origin })
  const fork = data.graph?.forks.find((item) => destinations.every((id) => item.options.some((option) => option.path.clips[0]?.source?.contentId === id)))
  expect(fork, 'Both approved destinations and their original authored anchor must be present in the local graph').toBeDefined()
  const atMs = fork!.atMs
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  const slider = page.getByRole('slider')
  const before = Math.floor((atMs - 2500) / 1000) * 1000
  const seek = async () => {
    await slider.fill(String(before))
    await slider.press('Tab')
  }
  await seek()
  await expect.poll(() => page.locator('video').evaluate((media: HTMLVideoElement) => media.currentTime)).toBeGreaterThan(atMs / 1000)
  const decision = page.getByRole('region', { name: 'Choose your path' })
  await expect(decision).toHaveCount(0)
  await page.getByRole('radio', { name: 'Interactive Listening' }).check()
  await seek()
  await expect(decision).toBeVisible()
  const first = fork!.options.find((option) => option.path.clips[0]?.source?.contentId === destinations[0])!
  const second = fork!.options.find((option) => option.path.clips[0]?.source?.contentId === destinations[1])!
  await expect(decision.getByRole('button', { name: first.title.en, exact: true })).toBeVisible()
  await expect(decision.getByRole('button', { name: second.title.en, exact: true })).toBeVisible()
  await decision.getByRole('button', { name: 'Defer and continue' }).click()
  await page.getByRole('link', { name: 'My Knowledge', exact: true }).filter({ visible: true }).click()
  await page.getByRole('tab', { name: 'Deferred Exploration', exact: true }).click()
  const deferred = page.getByRole('region', { name: 'Deferred exploration' })
  await deferred.getByRole('button', { name: first.title.en, exact: true }).click()
  await expect.poll(() => page.locator('video').evaluate((media: HTMLVideoElement) => media.currentSrc)).toContain(destinations[0])
  await expect.poll(() => page.locator('video').evaluate((media: HTMLVideoElement) => media.currentTime)).toBeGreaterThanOrEqual(first.path.clips[0].startMs / 1000)
})
