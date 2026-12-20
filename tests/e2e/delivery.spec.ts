import { expect, test } from '@playwright/test'

test('ordinary development exposes the approved index and rejects private paths', async ({ request }) => {
  expect((await request.get('/knowledge/index.json')).ok()).toBe(true)
  for (const path of [
    '/video/release-probe.mp4',
    '/knowledge/index.local.json',
    '/.muftaraq-private/release-probe.json',
    '/.env.release-probe',
  ]) {
    const response = await request.get(path)
    expect(response.status(), path).toBe(404)
    expect(response.headers()['cache-control']).toBe('no-store')
  }
})

for (const layout of [
  { width: 1280, height: 800, locale: 'en', dir: 'ltr', theme: 'light', settings: 'Settings', home: 'Home' },
  { width: 768, height: 850, locale: 'en', dir: 'ltr', theme: 'dark', settings: 'Settings', home: 'Home' },
  { width: 360, height: 780, locale: 'ar', dir: 'rtl', theme: 'dark', settings: 'الإعدادات', home: 'الرئيسية' },
]) {
  test('Studio and Listener remain usable at ' + layout.width + 'px', async ({ page }, info) => {
    await page.setViewportSize({ width: layout.width, height: layout.height })
    await page.addInitScript(({ locale, theme }) => localStorage.setItem('muftaraq:preferences',
      JSON.stringify({ version: 1, state: { locale, theme, listeningHistory: true } })), layout)
    await page.goto('/studio/WS-DEMO/settings')
    await expect(page.getByRole('heading', { name: layout.settings, level: 1 })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('dir', layout.dir)
    await expect(page.locator('html')).toHaveAttribute('data-theme', layout.theme)
    if (layout.width === 360) {
      const menu = page.getByRole('button', { name: 'فتح القائمة' })
      await menu.focus()
      await expect(menu).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('link', { name: 'مساحة المحتوى', exact: true }).last()).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(menu).toBeFocused()
    }
    await page.screenshot({ path: info.outputPath('studio-settings.png'), fullPage: true })
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    await page.goto('/app/home')
    await expect(page.getByRole('heading', { level: 1, name: layout.home })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-theme', layout.theme)
    await page.screenshot({ path: info.outputPath('listener-home.png'), fullPage: true })
  })
}

