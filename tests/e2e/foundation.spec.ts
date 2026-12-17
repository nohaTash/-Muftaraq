import { expect, test } from '@playwright/test'

test.describe('Phase 01 foundation', () => {
  test('welcome → App → tabs, in Arabic RTL with no horizontal scroll', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/auth\/welcome$/)
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')

    await page.getByRole('link', { name: /ادخل إلى التطبيق/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'الرئيسية' })).toBeVisible()

    await page.getByRole('navigation', { name: 'التنقل الرئيسي' }).locator(':visible').getByRole('link', { name: 'معرفتي' }).first().click()
    await expect(page).toHaveURL(/\/app\/knowledge$/)

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    expect(overflow).toBe(false)
  })

  test('preferences persist across reload', async ({ page }) => {
    await page.goto('/app/profile')
    await page.getByText('English', { exact: true }).click()
    await page.getByText('Dark', { exact: true }).click()
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.getByRole('heading', { level: 1, name: 'Profile' })).toBeVisible()
  })

  test('Studio navigation reaches every section', async ({ page, isMobile }, info) => {
    await page.goto('/studio/WS-001/overview')
    const mobile = info.project.name.startsWith('mobile') || isMobile
    for (const [name, title] of [
      ['مركز الرؤى', 'تحليلات الجمهور'],
      ['مُفترق Connect', 'دليل الضيوف'],
      ['مساحة المحتوى', 'مكتبة الحلقات'],
      ['الإعدادات', 'الإعدادات والصلاحيات'],
    ]) {
      if (mobile) await page.getByRole('button', { name: 'فتح القائمة' }).click()
      await page.getByRole('link', { name, exact: true }).first().click()
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
      const tabs = name === 'مركز الرؤى' ? ['الفجوات المعرفية', 'فرص المحتوى', 'رؤى الأرشيف']
        : name === 'مساحة المحتوى' ? ['إعداد الحلقة والبحث']
        : name === 'مُفترق Connect' ? ['القائمة المختصرة', 'الدعوات'] : []
      for (const tab of tabs) {
        await page.getByRole('link', { name: tab, exact: true }).click()
        await expect(page.getByRole('heading', { level: 1, name: tab })).toBeVisible()
      }
    }
  })
})
