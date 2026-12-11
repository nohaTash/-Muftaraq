import { useState } from 'react'
import { Link } from 'react-router'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, ArrowRight, Building2, Headphones, type LucideIcon } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { DEFAULT_WORKSPACE_ID, paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import { cn } from '@/utils/cn'

/**
 * The hub's signature: the entry choice *is* a fork point.
 * One path arrives from the headline, splits, and each branch ends at a platform.
 * Hovering/focusing a platform lights its branch and dims the other.
 *
 * Identity colours (decorative only): App = brand rose (human, listening),
 * Studio = brand blue (workbench). The shared gradient ties them together.
 */
type Branch = 'app' | 'studio'

const ease = [0.77, 0, 0.175, 1] as const

export function ForkChooser() {
  const t = useT()
  const rtl = usePreferences((s) => s.locale) === 'ar'
  const reduce = useReducedMotion()
  const [active, setActive] = useState<Branch | null>(null)

  const draw = (delay: number) =>
    reduce
      ? {}
      : { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: 0.8, delay, ease } }

  const branchOpacity = (b: Branch) => (active === null ? 0.9 : active === b ? 1 : 0.18)

  return (
    <div className="grid grid-cols-[44px_1fr] items-stretch sm:grid-cols-[minmax(120px,1fr)_minmax(0,440px)]">
      {/* The path. preserveAspectRatio="none" stretches it to the panels' height;
          non-scaling-stroke keeps the line width constant. */}
      <div className="relative" aria-hidden="true">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          fill="none"
          className={cn('absolute inset-0 h-full w-full overflow-visible', rtl && '-scale-x-100')}
        >
          <defs>
            <linearGradient id="hub-app" x1="0" y1="0" x2="100" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="var(--mf-brand-blue)" />
              <stop offset="0.55" stopColor="var(--mf-brand-violet)" />
              <stop offset="1" stopColor="var(--mf-brand-rose)" />
            </linearGradient>
            <linearGradient id="hub-studio" x1="0" y1="0" x2="100" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="var(--mf-brand-blue)" />
              <stop offset="0.55" stopColor="var(--mf-brand-violet)" />
              <stop offset="1" stopColor="var(--mf-brand-blue)" />
            </linearGradient>
          </defs>
          <motion.path
            d="M0 50 H52"
            stroke="url(#hub-app)"
            strokeWidth="3"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            {...draw(0.1)}
          />
          {(['app', 'studio'] as const).map((b, i) => (
            <motion.path
              key={b}
              d={b === 'app' ? 'M52 50 C76 50 76 24 100 24' : 'M52 50 C76 50 76 76 100 76'}
              stroke={`url(#hub-${b})`}
              strokeWidth={active === b ? 3.5 : 3}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              style={{ opacity: branchOpacity(b), transition: 'opacity 200ms ease, stroke-width 200ms ease' }}
              {...draw(0.75 + i * 0.12)}
            />
          ))}
        </svg>
        {/* fork point */}
        <span className="absolute top-1/2 start-[52%] size-4 -translate-y-1/2 rounded-full border-[3px] border-brand-violet bg-canvas ltr:-translate-x-1/2 rtl:translate-x-1/2" />
        {/* origin */}
        <span className="absolute top-1/2 start-0 size-2 -translate-y-1/2 rounded-full bg-brand-blue" />
        <span className="absolute bottom-[calc(50%+14px)] start-0 hidden pe-4 text-small text-ink-muted sm:block">
          {t('welcome.choose')}
        </span>
      </div>

      <ul className="flex flex-col gap-3" onPointerLeave={() => setActive(null)}>
        <PlatformEntry
          branch="app"
          to={paths.app.home}
          icon={Headphones}
          title={t('welcome.enterApp')}
          audience={t('welcome.listenerSide')}
          line={t('welcome.app.line')}
          onActivate={setActive}
        />
        <PlatformEntry
          branch="studio"
          to={paths.studio.section(DEFAULT_WORKSPACE_ID, 'overview')}
          icon={Building2}
          title={t('welcome.enterStudio')}
          audience={t('welcome.studioSide')}
          line={t('welcome.studio.line')}
          onActivate={setActive}
        />
      </ul>
    </div>
  )
}

type PlatformEntryProps = {
  branch: Branch
  to: string
  icon: LucideIcon
  title: string
  audience: string
  line: string
  onActivate: (b: Branch | null) => void
}

function PlatformEntry({ branch, to, icon: Icon, title, audience, line, onActivate }: PlatformEntryProps) {
  const rtl = usePreferences((s) => s.locale) === 'ar'
  const Arrow = rtl ? ArrowLeft : ArrowRight
  const tone = branch === 'app' ? 'text-brand-rose' : 'text-brand-blue'

  return (
    <li>
      <Link
        to={to}
        onPointerEnter={() => onActivate(branch)}
        onFocus={() => onActivate(branch)}
        onBlur={() => onActivate(null)}
        className={cn(
          'pressable group relative flex min-h-32 items-center gap-4 rounded-lg border border-line bg-surface p-5',
          'hover:border-line-strong hover:shadow-md focus-visible:shadow-md',
        )}
      >
        {/* branch terminal: where the line meets the panel */}
        <span
          aria-hidden="true"
          className={cn(
            'absolute top-1/2 start-0 size-3 -translate-y-1/2 rounded-full border-2 border-current bg-canvas ltr:-translate-x-1/2 rtl:translate-x-1/2',
            tone,
          )}
        />
        <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-md bg-elevated', tone)}>
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-caption text-ink-muted">{audience}</span>
          <span className="mt-0.5 block text-h3 text-ink">{title}</span>
          <span className="mt-1 block text-body text-ink-muted">{line}</span>
        </span>
        <Arrow
          aria-hidden="true"
          className="size-5 shrink-0 text-ink-muted transition-transform duration-200 ease-out group-hover:text-ink ltr:group-hover:translate-x-1 rtl:group-hover:-translate-x-1"
        />
      </Link>
    </li>
  )
}
