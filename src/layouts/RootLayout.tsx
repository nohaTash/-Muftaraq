import { Outlet } from 'react-router'
import { useApplyPreferences } from '@/hooks/useApplyPreferences'
import { useT } from '@/hooks/useT'

/**
 * Top of the route tree. Applies theme/language to <html> once for the whole
 * app, and provides a keyboard "skip to content" link.
 * <Outlet /> = "render the matched child route here".
 */
export function RootLayout() {
  useApplyPreferences()
  const t = useT()
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[var(--mf-z-toast)] focus:rounded-sm focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
      >
        {t('a11y.skipToContent')}
      </a>
      <Outlet />
    </>
  )
}
