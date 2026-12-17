import { expect, test } from '@playwright/test'

test('create, update, reload and isolate production projects by workspace', async ({ page }) => {
  await page.goto('/studio/WS-001/content')
  await page.getByRole('button', { name: 'حلقة جديدة' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'مشروع إنتاج جديد' })).toBeVisible()
  await dialog.getByLabel('اسم المشروع').fill('سلسلة التاريخ الشفهي')
  await dialog.getByLabel('الوصف').fill('مشروع تجريبي أدخله المستخدم.')
  await dialog.getByLabel('الموعد النهائي').fill('2027-01-30')
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect(page).toHaveURL(/production\?episode=/)

  await page.goto('/studio/WS-001/content')
  const projectStage = page.getByRole('combobox', { name: 'نقل إلى مرحلة: سلسلة التاريخ الشفهي' })
  await expect(projectStage).toHaveValue('idea')
  await expect(page.getByText('2027-01-30')).toBeVisible()
  await projectStage.selectOption('research')
  await expect(projectStage).toHaveValue('research')

  await page.getByRole('button', { name: 'تعديل المشروع: سلسلة التاريخ الشفهي' }).click()
  await dialog.getByLabel('اسم المشروع').fill('سلسلة التاريخ الشفهي — مراجعة')
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('combobox', { name: 'نقل إلى مرحلة: سلسلة التاريخ الشفهي — مراجعة' })).toHaveValue('research')

  await page.reload()
  await expect(page.getByRole('combobox', { name: 'نقل إلى مرحلة: سلسلة التاريخ الشفهي — مراجعة' })).toHaveValue('research')

  await page.goto('/studio/WS-002/content')
  await expect(page.getByText('ما فيه حلقات للحين')).toBeVisible()
  await expect(page.getByText('سلسلة التاريخ الشفهي — مراجعة')).toHaveCount(0)
})
