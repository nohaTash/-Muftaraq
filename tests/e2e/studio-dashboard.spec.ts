import { expect, test } from '@playwright/test'

test('demo workspace labels fictional records and the episode road filters project KPIs', async ({ page }) => {
  await page.goto('/studio/WS-DEMO/overview')
  await expect(page.getByText('بيانات خيالية').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'أهلًا في استوديو مُفترق' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'جرّب لوحة Studio ببيانات توضيحية' })).toBeVisible()

  await page.getByRole('button', { name: 'تحميل بيانات العرض' }).click()
  const totalProjects = page.locator('dl > div').filter({ hasText: 'إجمالي المشاريع' })
  await expect(totalProjects.getByText('8', { exact: true })).toBeVisible()

  // Recording and editing share one stop on the road.
  await expect(page.getByRole('button', { name: 'التسجيل والمونتاج: 2' })).toBeVisible()

  const ideaStop = page.getByRole('button', { name: 'الفكرة: 1' })
  await ideaStop.click()
  await expect(ideaStop).toHaveAttribute('aria-pressed', 'true')
  await expect(totalProjects.getByText('1', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'مسح المرشحات' }).click()
  await expect(totalProjects.getByText('8', { exact: true })).toBeVisible()

  await page.getByLabel('مساحة العمل', { exact: true }).selectOption('WS-001')
  await expect(page).toHaveURL(/\/studio\/WS-001\/overview$/)
})

test('the welcome map introduces the three Studio sections by their sidebar names', async ({ page }) => {
  await page.goto('/studio/WS-DEMO/overview')
  await expect(page.getByRole('heading', { level: 3, name: 'مركز الرؤى' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 3, name: 'مُفترق Connect' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 3, name: 'مساحة المحتوى' })).toBeVisible()

  await page.getByRole('link', { name: 'ادخل مُفترق Connect' }).click()
  await expect(page).toHaveURL(/\/studio\/WS-DEMO\/connect$/)
  await page.goBack()

  await page.getByRole('link', { name: 'الفجوات المعرفية', exact: true }).click()
  await expect(page).toHaveURL(/\/studio\/WS-DEMO\/analytics\?tab=gaps$/)
  await page.goBack()

  await page.getByRole('link', { name: 'ادخل مساحة المحتوى' }).click()
  await expect(page).toHaveURL(/\/studio\/WS-DEMO\/content$/)
})
