import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '@/routes/router'
import { usePreferences } from '@/stores/preferencesStore'

function renderAt(url: string) {
  const router = createMemoryRouter(routes, { initialEntries: [url] })
  render(<RouterProvider router={router} />)
  return router
}

const heading = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name }, { timeout: 4000 })

describe('routing', () => {
  beforeEach(() => {
    usePreferences.setState({ locale: 'ar', theme: 'system', studioSidebarCollapsed: false })
  })

  it('"/" redirects to the welcome page', async () => {
    const router = renderAt('/')
    await waitFor(() => expect(router.state.location.pathname).toBe('/auth/welcome'))
  })

  it.each<[string, string | RegExp]>([
    ['/app/home', 'الرئيسية'],
    ['/app/explore', 'استكشاف'],
    ['/app/ai', 'مُفترق AI'],
    ['/app/knowledge', 'معرفتي'],
    ['/app/profile', 'الملف الشخصي'],
    ['/app/content/EP-001', 'كيف يتعلم الدماغ؟'],
    ['/app/content/CC-WMEG-02', 'الحلقة الثانية مع سيف الدين'],
    ['/app/content/EP-404', 'هذا المحتوى غير موجود'],
    ['/app/player', 'لا يوجد ما يُشغَّل الآن'],
    // An unknown session now gets the real summary's honest not-found state (was a scaffold).
    ['/app/summary/S-1', 'لا توجد رحلة بهذا المعرّف على هذا الجهاز'],
    ['/studio/WS-001/overview', 'نظرة عامة'],
    ['/studio/WS-001/content', 'مكتبة الحلقات'],
    ['/studio/WS-001/production', 'إعداد الحلقة والبحث'],
    ['/studio/WS-001/connect', /^دليل الضيوف/],
    ['/studio/WS-001/research', 'إعداد الحلقة والبحث'],
    ['/studio/WS-001/branches', 'إعداد الحلقة والبحث'],
    ['/studio/WS-002/analytics', 'أداء حلقاتك'],
    ['/studio/WS-002/opportunities', 'أفكار حلقاتك القادمة'],
    ['/studio/WS-001/archive', 'الأرشيف'],
    ['/studio/WS-001/settings', 'الإعدادات'],
  ])('%s renders its screen', async (url, title) => {
    renderAt(url)
    expect(await heading(title)).toBeInTheDocument()
  })

  it('unknown URLs show the not-found state', async () => {
    renderAt('/nowhere')
    expect(await screen.findByRole('heading', { name: 'هذه الصفحة غير موجودة' })).toBeInTheDocument()
  })

  it('unknown workspace shows a recoverable state, not a crash', async () => {
    renderAt('/studio/WS-999/overview')
    expect(await screen.findByRole('heading', { name: 'مساحة العمل غير موجودة' })).toBeInTheDocument()
  })

  it('bottom tabs navigate between App screens', async () => {
    const user = userEvent.setup()
    const router = renderAt('/app/home')
    await heading('الرئيسية')
    const [tabBarExplore] = screen.getAllByRole('link', { name: 'استكشاف' })
    await user.click(tabBarExplore)
    expect(router.state.location.pathname).toBe('/app/explore')
    expect(await heading('استكشاف')).toBeInTheDocument()
  })

  it('switching language re-renders copy and flips direction', async () => {
    const user = userEvent.setup()
    renderAt('/app/profile')
    await heading('الملف الشخصي')
    await user.click(screen.getByRole('radio', { name: 'English' }))
    expect(await heading('Profile')).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.documentElement.lang).toBe('en')
  })

  it('choosing dark theme sets data-theme on <html>', async () => {
    const user = userEvent.setup()
    renderAt('/app/profile')
    await heading('الملف الشخصي')
    await user.click(screen.getByRole('radio', { name: 'داكن' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('workspace switcher keeps the current section', async () => {
    const user = userEvent.setup()
    const router = renderAt('/studio/WS-001/analytics')
    await heading('أداء حلقاتك')
    // Desktop sidebar switcher (drawer is closed so only one exists).
    await user.click(screen.getByRole('button', { expanded: false, name: /آفاق المعرفة/ }))
    await user.click(await screen.findByRole('link', { name: /مدار ميديا/ }))
    expect(router.state.location.pathname).toBe('/studio/WS-002/analytics')
  })
})
