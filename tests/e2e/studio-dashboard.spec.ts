import { expect, test } from '@playwright/test'

test('demo workspace labels fictional records and dashboard charts filter project KPIs', async ({ page }) => {
  await page.goto('/studio/WS-DEMO/overview')
  await expect(page.getByText('بيانات خيالية').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'جرّب لوحة Studio ببيانات توضيحية' })).toBeVisible()

  await page.getByRole('button', { name: 'تحميل بيانات العرض' }).click()
  const totalProjects = page.locator('article').filter({ hasText: 'إجمالي المشاريع' })
  await expect(totalProjects.getByText('8', { exact: true })).toBeVisible()

  const ideaBar = page.getByRole('button', { name: 'فكرة: 1' })
  await ideaBar.click()
  await expect(ideaBar).toHaveAttribute('aria-pressed', 'true')
  await expect(totalProjects.getByText('1', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'مسح المرشحات' }).click()
  await expect(totalProjects.getByText('8', { exact: true })).toBeVisible()

  await page.getByLabel('مساحة العمل', { exact: true }).selectOption('WS-001')
  await expect(page).toHaveURL(/\/studio\/WS-001\/overview$/)
})
