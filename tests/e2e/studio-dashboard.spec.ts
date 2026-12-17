import { expect, test } from '@playwright/test'

test('demo workspace labels fictional records and the episode road leads to the library', async ({ page }) => {
  await page.goto('/studio/WS-DEMO/overview')
  await expect(page.getByText('بيانات خيالية').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'أهلًا في استوديو مُفترق' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'جرّب لوحة Studio ببيانات توضيحية' })).toBeVisible()

  await page.getByRole('button', { name: 'تحميل بيانات العرض' }).click()
  // Recording and editing share one stop on the road.
  await expect(page.getByRole('link', { name: 'التسجيل والمونتاج: 2' })).toBeVisible()
  // Pick up where you left off.
  await expect(page.getByRole('heading', { name: 'آخر حلقة اشتغلتي عليها' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'كمّل التجهيز' })).toBeVisible()

  // A stop opens the library filtered to it.
  await page.getByRole('link', { name: 'الفكرة: 1' }).click()
  await expect(page).toHaveURL(/\/studio\/WS-DEMO\/content\?stage=idea$/)
  await expect(page.getByRole('combobox', { name: 'المرحلة' })).toHaveValue('idea')
  await expect(page.getByRole('link', { name: 'كمّل التجهيز' })).toHaveCount(1)

  await page.goto('/studio/WS-DEMO/overview')
  await page.getByRole('link', { name: 'التسجيل والمونتاج: 2' }).click()
  await expect(page.getByRole('combobox', { name: 'المرحلة' })).toHaveValue('recording,editing')
  await expect(page.getByRole('link', { name: 'كمّل التجهيز' })).toHaveCount(2)

  await page.goto('/studio/WS-DEMO/overview')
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

  await page.getByRole('link', { name: 'أفكار حلقاتك القادمة', exact: true }).click()
  await expect(page).toHaveURL(/\/studio\/WS-DEMO\/opportunities$/)
  await page.goBack()

  await page.getByRole('link', { name: 'ادخل مساحة المحتوى' }).click()
  await expect(page).toHaveURL(/\/studio\/WS-DEMO\/content$/)
})
