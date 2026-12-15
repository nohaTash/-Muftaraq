import { act } from '@testing-library/react'
import { usePreferences } from '@/stores/preferencesStore'

describe('preferences store', () => {
  beforeEach(() => {
    usePreferences.setState({ locale: 'ar', theme: 'system', studioSidebarCollapsed: false, decisionSeconds: 15 })
  })

  it('updates locale and theme', () => {
    act(() => usePreferences.getState().setLocale('en'))
    act(() => usePreferences.getState().setTheme('dark'))
    expect(usePreferences.getState().locale).toBe('en')
    expect(usePreferences.getState().theme).toBe('dark')
  })

  it('persists to localStorage under the key the pre-paint script reads', () => {
    act(() => usePreferences.getState().setTheme('light'))
    const stored = JSON.parse(localStorage.getItem('muftaraq:preferences')!)
    expect(stored.state).toEqual({ locale: 'ar', theme: 'light', studioSidebarCollapsed: false, decisionSeconds: 15, listeningHistory: false })
  })

  it('toggles the Studio sidebar', () => {
    act(() => usePreferences.getState().toggleStudioSidebar())
    expect(usePreferences.getState().studioSidebarCollapsed).toBe(true)
  })
})
