import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { useT } from '@/hooks/useT'
import { destinations, tabPath } from '@/layouts/studio/studioDestinations'
import type { TranslationKey } from '@/locales/types'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import { cn } from '@/utils/cn'

/**
 * Studio home hero: the logo leads, then one path forks into the Studio's three
 * sections — named and iconed exactly as in the sidebar, so a first visit
 * teaches the navigation. Order follows the creator's flow (discover → guest →
 * prepare), but any section can be the starting point.
 */
const stops: { section: 'analytics' | 'connect' | 'content'; verb: TranslationKey; body: TranslationKey; tint: string }[] = [
  { section: 'analytics', verb: 'studio.home.hub.verb', body: 'studio.home.hub.body', tint: 'var(--turquoise)' },
  { section: 'connect', verb: 'studio.home.connect.verb', body: 'studio.home.connect.body', tint: 'var(--peach)' },
  { section: 'content', verb: 'studio.home.workspace.verb', body: 'studio.home.workspace.body', tint: 'var(--violet)' },
]

const ease = [0.77, 0, 0.175, 1] as const

type StudioMapProps = {
  workspaceId: string
  activeCount: number | null
}

export function StudioMap({ workspaceId, activeCount }: StudioMapProps) {
  const t = useT()
  const rtl = usePreferences((s) => s.locale) === 'ar'
  const reduce = useReducedMotion()
  const [active, setActive] = useState<number | null>(null)
  const Arrow = rtl ? ArrowLeft : ArrowRight

  // Column centres, in reading order (mirrored in Arabic).
  const xs = [100 / 6, 50, 500 / 6].map((x) => (rtl ? 100 - x : x))
  const draw = (delay: number) =>
    reduce ? {} : { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: 0.8, delay, ease } }
  const opacity = (i: number) => (active === null ? 0.95 : active === i ? 1 : 0.2)

  return (
    <section aria-labelledby="studio-welcome" className="studio-hero relative overflow-hidden rounded-lg border border-line px-5 pt-8 pb-5 sm:px-8">
      <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
        <Logo variant="mark" className="h-16 drop-shadow-md sm:h-20" />
        <h2 id="studio-welcome" className="mt-4 text-h1 text-ink sm:text-display">{t('studio.home.welcome')}</h2>
        <p className="mt-3 text-body-lg text-ink-muted text-pretty">{t('studio.home.lead')}</p>
        <Link
          to={paths.studio.section(workspaceId, 'production')}
          className="pressable mt-4 inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface/80 px-4 text-small text-ink-muted hover:text-ink"
        >
          <span className="text-body font-semibold text-ink tabular-nums">{activeCount ?? '—'}</span>
          {t('studio.home.onRoad')}
          <Arrow className="size-4" aria-hidden="true" />
        </Link>
      </div>

      {/* The fork: one stem from the welcome, three branches to the sections. */}
      <div className="relative mt-4 hidden h-24 lg:block" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            {stops.map((stop, i) => (
              <linearGradient key={stop.section} id={`map-${i}`} x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
                <stop offset="0.35" stopColor="var(--mf-brand-violet)" />
                <stop offset="1" stopColor={stop.tint} />
              </linearGradient>
            ))}
            <linearGradient id="map-stem" x1="0" y1="0" x2="0" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="var(--mf-brand-blue)" />
              <stop offset="1" stopColor="var(--mf-brand-violet)" />
            </linearGradient>
          </defs>
          <motion.path d="M50 0 V40" stroke="url(#map-stem)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" {...draw(0.1)} />
          {xs.map((x, i) => (
            <motion.path
              key={i}
              d={`M50 40 C50 72 ${x} 68 ${x} 100`}
              stroke={`url(#map-${i})`}
              strokeWidth={active === i ? 4 : 3}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              style={{ opacity: opacity(i), transition: 'opacity 200ms ease, stroke-width 200ms ease' }}
              {...draw(0.6 + i * 0.12)}
            />
          ))}
        </svg>
        {/* fork point */}
        <span className="absolute start-1/2 top-[40%] size-4 -translate-y-1/2 rounded-full border-[3px] border-brand-violet bg-canvas ltr:-translate-x-1/2 rtl:translate-x-1/2" />
        <span className="absolute start-[calc(50%+14px)] top-[16%] -translate-y-1/2 whitespace-nowrap text-small font-medium text-ink-muted">
          {t('welcome.choose')}
        </span>
      </div>

      <ol className="mt-6 grid gap-3 lg:mt-0 lg:grid-cols-3" onPointerLeave={() => setActive(null)}>
        {stops.map((stop, i) => {
          const destination = destinations.find((item) => item.section === stop.section)!
          const Icon = destination.icon
          return (
            <li
              key={stop.section}
              style={{ '--tint': stop.tint } as CSSProperties}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className={cn(
                'relative flex flex-col rounded-lg border bg-surface p-5 transition-[box-shadow,border-color] duration-200',
                active === i ? 'border-[color-mix(in_srgb,var(--tint)_55%,var(--mf-line))] shadow-md' : 'border-line',
              )}
            >
              {/* where the branch meets the card */}
              <span aria-hidden="true" className="absolute -top-1.5 start-1/2 hidden size-3 rounded-full border-2 border-[var(--tint)] bg-canvas ltr:-translate-x-1/2 rtl:translate-x-1/2 lg:block" />
              <div className="flex items-center gap-3">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-[color-mix(in_srgb,var(--tint)_20%,var(--mf-surface))] text-ink">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-caption font-medium text-ink-muted">
                    <span className="tabular-nums">{i + 1}</span> · {t(stop.verb)}
                  </p>
                  <h3 className="text-h3 text-ink">{t(destination.label)}</h3>
                </div>
              </div>
              <p className="mt-3 flex-1 text-small text-ink-muted">{t(stop.body)}</p>

              <p className="mt-4 text-caption font-medium text-ink-muted">{t('studio.home.inside')}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {destination.tabs.map((tab) => (
                  <li key={tab.label}>
                    <Link
                      to={tabPath(workspaceId, tab)}
                      className="pressable inline-flex min-h-8 items-center rounded-full border border-line px-3 text-caption text-ink hover:border-[var(--tint)] hover:bg-[color-mix(in_srgb,var(--tint)_12%,var(--mf-surface))]"
                    >
                      {t(tab.label)}
                    </Link>
                  </li>
                ))}
              </ul>

              <Link
                to={paths.studio.section(workspaceId, stop.section)}
                className="pressable mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-sm bg-[color-mix(in_srgb,var(--tint)_16%,var(--mf-surface))] px-4 text-small font-semibold text-ink hover:bg-[color-mix(in_srgb,var(--tint)_26%,var(--mf-surface))]"
              >
                {t('studio.home.enter')} {t(destination.label)}
                <Arrow className="size-4" aria-hidden="true" />
              </Link>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
