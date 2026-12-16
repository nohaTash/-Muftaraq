import { expect, test } from '@playwright/test'

test('create, update, reload and isolate production projects by workspace', async ({ page }) => {
  await page.goto('/studio/WS-001/production')
  await page.getByText('إدارة الإنتاج', { exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'لوحة سير الإنتاج' })).toBeVisible()

  await page.getByRole('button', { name: 'مشروع إنتاج جديد' }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'مشروع إنتاج جديد' })).toBeVisible()
  await dialog.getByLabel('اسم المشروع').fill('سلسلة التاريخ الشفهي')
  await dialog.getByLabel('الوصف').fill('مشروع تجريبي أدخله المستخدم.')
  await dialog.getByLabel('الموعد النهائي').fill('2027-01-30')
  await dialog.getByRole('button', { name: 'حفظ' }).click()

  const projectStage = page.getByRole('combobox', { name: 'نقل إلى مرحلة: سلسلة التاريخ الشفهي' })
  await expect(projectStage).toHaveValue('idea')
  await projectStage.selectOption('research')
  await expect(page.getByRole('heading', { name: 'بحث', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'تعديل المشروع: سلسلة التاريخ الشفهي' }).click()
  await dialog.getByLabel('اسم المشروع').fill('سلسلة التاريخ الشفهي — مراجعة')
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('combobox', { name: 'نقل إلى مرحلة: سلسلة التاريخ الشفهي — مراجعة' })).toHaveValue('research')

  await page.reload()
  await page.getByText('إدارة الإنتاج', { exact: true }).first().click()
  await expect(page.getByRole('combobox', { name: 'نقل إلى مرحلة: سلسلة التاريخ الشفهي — مراجعة' })).toHaveValue('research')

  await page.goto('/studio/WS-002/production')
  await page.getByText('إدارة الإنتاج', { exact: true }).first().click()
  await expect(page.getByText('لا توجد مشاريع إنتاج بعد')).toBeVisible()
  await expect(page.getByText('سلسلة التاريخ الشفهي — مراجعة')).toHaveCount(0)
})
