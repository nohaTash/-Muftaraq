import { useEffect, useRef } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { QuickLanguageToggle, QuickThemeToggle } from '@/components/preferences/PreferenceControls'
import { HomeHeaderActions } from '@/features/home/HomeHeaderActions'
import { audioEngine } from '@/features/player/audioEngine'
import { MiniPlayer } from '@/features/player/MiniPlayer'
import { usePlayer } from '@/features/player/playerStore'
import { paths } from '@/routes/paths'
import { cn } from '@/utils/cn'
import { AppNav } from './AppNav'

/**
 * MUFTARAQ App shell (spec ch.11): header, scrollable main, global mini player,
 * five tabs, safe areas. Mobile-first; on desktop the tabs become a side rail.
 *
 * Personality: immersive and comfortable — larger type, rounder surfaces,
 * covers, the player always one tap away.
 */
export function AppShell() {
  const { pathname, search, hash } = useLocation()
  const homeReturn = useRef<string>(paths.app.home)
  const hasContent = usePlayer((s) => s.contentId !== null)
  const showMini = hasContent && pathname !== paths.app.player
  const isHome = pathname === paths.app.home

  useEffect(() => {
    if (isHome) homeReturn.current = paths.app.home + search + hash
  }, [isHome, search, hash])

  useEffect(() => {
    const refresh = () => void audioEngine.refreshBalance().catch(() => {})
    void audioEngine.init().then(refresh, () => {})
    const balanceTimer = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(balanceTimer)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return (
    <div data-surface="app" className="min-h-dvh bg-canvas text-body-lg lg:ps-24">
      {/* Desktop rail */}
      <aside className="fixed inset-y-0 start-0 z-[var(--mf-z-nav)] hidden w-24 flex-col items-center border-e border-line bg-surface py-5 lg:flex">
        <Link to={paths.welcome} className="mb-6 rounded-sm">
          <Logo variant="mark" className="h-11" />
        </Link>
        <div className="w-full px-2">
          <AppNav layout="rail" />
        </div>
      </aside>

      {/* Header */}
      <header className="sticky top-0 z-[var(--mf-z-sticky)] border-b border-line bg-canvas/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className={cn('mx-auto flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8', isHome ? 'max-w-7xl' : 'max-w-6xl')}>
          <Link to={paths.welcome} className="rounded-sm lg:invisible">
            <Logo variant="mark" className="h-8" />
          </Link>
          <div className="flex items-center gap-1">
            <QuickLanguageToggle />
            <QuickThemeToggle />
            {isHome ? <HomeHeaderActions /> : null}
          </div>
        </div>
      </header>

      <main
        id="main"
        className={cn(
          'mx-auto px-4 pt-6 sm:px-6 lg:px-8',
          isHome ? 'max-w-7xl sm:pt-8' : 'max-w-6xl',
          showMini
            ? 'pb-[calc(var(--mf-app-tabbar)+env(safe-area-inset-bottom)+6.5rem)] lg:pb-28'
            : 'pb-[calc(var(--mf-app-tabbar)+env(safe-area-inset-bottom)+2rem)] lg:pb-12',
        )}
      >
        <Outlet context={homeReturn} />
      </main>

      {/* Bottom dock: mini player + (mobile) tab bar */}
      <div className="fixed inset-x-0 bottom-0 z-[var(--mf-z-nav)] lg:start-24">
        {showMini ? <MiniPlayer /> : null}
        <div className="border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
          <AppNav layout="bar" />
        </div>
      </div>
    </div>
  )
}
