import { expect, test } from '@playwright/test'

test('Studio launcher and responsive panel without inference', async ({ page }) => {
  await page.goto('/studio/WS-DEMO/overview?lang=ar&ai=open')
  const chat = page.getByRole('dialog', { name: 'مُفترق AI' })
  await expect(chat).toBeVisible()
  await expect(chat.locator('h2')).toHaveText('أهلًا، أنا مُفترق.')
  await expect(chat).toHaveCSS('width', '476px')
  await page.setViewportSize({ width: 360, height: 740 })
  await expect(chat).toHaveCSS('width', '360px')
  await expect(chat.locator('textarea')).toBeInViewport()
  await chat.getByLabel('تصغير').click()
  await page.getByRole('button', {name:'مُفترق AI'}).click()
  await chat.getByLabel('إغلاق').click()
  await expect(chat).toHaveCount(0)
})
