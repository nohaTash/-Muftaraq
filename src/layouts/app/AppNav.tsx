import { NavLink, useLocation } from 'react-router'
import { useT } from '@/hooks/useT'
import { appNav } from '@/routes/navigation'
import { cn } from '@/utils/cn'

/**
 * App tab navigation, rendered two ways from the same data:
 * - "bar": bottom tab bar on phones/tablets
 * - "rail": vertical rail on desktop (>= 1024px)
 * Tapping the already-active tab scrolls to the top (spec ch.11).
 */
type AppNavProps = { layout: 'bar' | 'rail' }

export function AppNav({ layout }: AppNavProps) {
  const t = useT()
  const { pathname } = useLocation()

  const scrollTopIfActive = (to: string) => {
    if (pathname === to) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
    }
  }

  return (
    <nav aria-label={t('nav.app.label')}>
      <ul className={layout === 'bar' ? 'grid grid-cols-5' : 'flex flex-col gap-1'}>
        {appNav.map(({ to, labelKey, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              onClick={() => scrollTopIfActive(to)}
              className={({ isActive }) =>
                cn(
                  'pressable group relative flex flex-col items-center justify-center gap-1 text-caption',
                  layout === 'bar' ? 'h-[var(--mf-app-tabbar)] px-1' : 'h-16 rounded-sm px-2 hover:bg-elevated',
                  isActive ? 'font-medium text-ink' : 'text-ink-muted hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {/* The brand "path" line marks where you are. */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'brand-path absolute rounded-full transition-opacity duration-200',
                      layout === 'bar' ? 'top-0 h-0.5 w-8' : 'start-0 top-1/2 h-8 w-[3px] -translate-y-1/2',
                      isActive ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  <Icon className="size-6" strokeWidth={isActive ? 2 : 1.75} aria-hidden="true" />
                  <span className="line-clamp-2 max-w-full text-center leading-tight">{t(labelKey)}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
