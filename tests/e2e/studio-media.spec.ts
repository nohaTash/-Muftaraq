import { expect, test } from '@playwright/test'

test('upload, find, edit and confirm deletion of workspace media', async ({ page }) => {
  // The media library is shared by all episodes and lives on the preparation page.
  const openMedia = () => page.getByText('مكتبة الوسائط المشتركة', { exact: true }).click()
  await page.goto('/studio/WS-001/production')
  await openMedia()
  await expect(page.getByRole('heading', { name: 'مكتبة الوسائط', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'إضافة وسائط' }).first().click()
  const form = page.getByRole('dialog')
  await form.getByLabel('ملف صوت أو فيديو').setInputFiles({
    name: 'archive-interview.mp3',
    mimeType: 'audio/mpeg',
    buffer: Buffer.from('test audio'),
  })
  await form.getByLabel('العنوان').fill('مقابلة الأرشيف')
  await form.getByLabel('الوصف').fill('مقابلة عن مواد الأرشيف.')
  await form.getByLabel('الفئة').fill('مقابلات')
  await form.getByLabel('الوسوم').fill('تاريخ، أرشيف')
  await form.getByLabel('حقوق الاستخدام والمصدر').fill('إذن داخلي مسجل.')
  await form.getByLabel('رابط المصدر (اختياري)').fill('https://example.org/archive')
  await form.getByRole('button', { name: 'حفظ' }).click()

  const asset = page.getByRole('article').filter({ hasText: 'مقابلة الأرشيف' })
  await expect(asset).toBeVisible()
  await page.reload()
  await openMedia()
  await expect(page.getByRole('article').filter({ hasText: 'مقابلة الأرشيف' })).toBeVisible()

  await page.goto('/studio/WS-002/production')
  await openMedia()
  await expect(page.getByText('مكتبة الوسائط فارغة')).toBeVisible()
  await expect(page.getByText('مقابلة الأرشيف')).toHaveCount(0)

  await page.goto('/studio/WS-001/production')
  await openMedia()
  await page.getByRole('button', { name: 'عرض قائمة' }).click()
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByRole('searchbox', { name: 'ابحث بالعنوان أو الوصف أو الوسوم أو المصدر' }).fill('أرشيف')
  await expect(page.getByRole('row', { name: /مقابلة الأرشيف/ })).toBeVisible()
  await page.getByRole('combobox', { name: 'نوع الملف' }).selectOption('video')
  await expect(page.getByText('لا توجد وسائط تطابق البحث أو عوامل التصفية.')).toBeVisible()
  await page.getByRole('combobox', { name: 'نوع الملف' }).selectOption('audio')

  await page.getByRole('button', { name: 'تعديل: مقابلة الأرشيف' }).click()
  const editForm = page.getByRole('dialog')
  await editForm.getByLabel('العنوان').fill('مقابلة الأرشيف — نسخة منقحة')
  await editForm.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('row', { name: /مقابلة الأرشيف — نسخة منقحة/ })).toBeVisible()

  await page.getByRole('button', { name: 'حذف: مقابلة الأرشيف — نسخة منقحة' }).click()
  const confirmation = page.getByRole('dialog')
  await expect(confirmation.getByText('لا يمكن التراجع عن هذا الإجراء.')).toBeVisible()
  await confirmation.getByRole('button', { name: 'حذف' }).click()
  await expect(page.getByText('مكتبة الوسائط فارغة')).toBeVisible()
})
