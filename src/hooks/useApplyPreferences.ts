import { useEffect, useSyncExternalStore } from 'react'
import { directionOf } from '@/locales'
import { usePreferences } from '@/stores/preferencesStore'

const darkQuery = '(prefers-color-scheme: dark)'

function subscribeToSystemTheme(onChange: () => void) {
  const mql = window.matchMedia(darkQuery)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}
const systemPrefersDark = () => window.matchMedia(darkQuery).matches

/** The theme actually shown ('light' | 'dark'), resolving "system" live. */
export function useResolvedTheme() {
  const theme = usePreferences((s) => s.theme)
  const systemDark = useSyncExternalStore(subscribeToSystemTheme, systemPrefersDark, () => false)
  return theme === 'system' ? (systemDark ? 'dark' : 'light') : theme
}

/**
 * Syncs preferences onto <html>: data-theme, lang and dir.
 * useEffect = "after React paints, do this side effect outside React" —
 * here, touching the real DOM element that React doesn't own.
 */
export function useApplyPreferences() {
  const locale = usePreferences((s) => s.locale)
  const resolvedTheme = useResolvedTheme()

  useEffect(() => {
    const root = document.documentElement
    root.lang = locale
    root.dir = directionOf(locale)
  }, [locale])

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme
    // Browser UI colour (mobile address bar) follows the canvas token.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolvedTheme === 'dark' ? '#0b0d14' : '#f7f8fc')
  }, [resolvedTheme])
}
