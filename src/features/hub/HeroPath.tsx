import { motion, useReducedMotion } from 'motion/react'
import { Archive, BookOpen, Mic, Play, type LucideIcon } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { usePreferences } from '@/stores/preferencesStore'
import { cn } from '@/utils/cn'

/**
 * The hero's illustration: one episode (a sound wave) reaches a fork point and opens
 * into knowledge paths (a study, a guest, an archive recording). Decorative only:
 * the headline beside it says the same thing in words.
 */
const bars = [10, 22, 34, 18, 40, 28, 14, 36, 24, 44, 20, 30, 16, 26, 12]
const ease = [0.77, 0, 0.175, 1] as const

export function HeroPath() {
  const t = useT()
  const rtl = usePreferences((s) => s.locale) === 'ar'
  const reduce = useReducedMotion()
  const draw = (delay: number) =>
    reduce ? {} : { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: 0.9, delay, ease } }
  const appear = (delay: number) =>
    reduce ? {} : { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4, delay } }

  // y positions (in the 0–300 viewBox) where each branch ends.
  const ends: { y: number; icon: LucideIcon; label: string; tone: string }[] = [
    { y: 50, icon: BookOpen, label: t('welcome.hero.study'), tone: 'text-brand-blue' },
    { y: 150, icon: Mic, label: t('welcome.hero.guest'), tone: 'text-brand-violet' },
    { y: 250, icon: Archive, label: t('welcome.hero.archive'), tone: 'text-brand-rose' },
  ]

  return (
    <div aria-hidden="true" className="relative mx-auto aspect-[4/3] w-full max-w-[520px] select-none">
      <div
        className="absolute inset-0 rounded-[2rem] border border-line"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 55% 60% at 20% 50%, color-mix(in srgb, var(--mf-brand-blue) 12%, transparent), transparent 70%),' +
            'radial-gradient(ellipse 50% 70% at 85% 50%, color-mix(in srgb, var(--mf-brand-rose) 12%, transparent), transparent 70%),' +
            'radial-gradient(ellipse 40% 40% at 55% 50%, color-mix(in srgb, var(--mf-brand-violet) 14%, transparent), transparent 70%)',
        }}
      />
      <svg viewBox="0 0 400 300" fill="none" className={cn('absolute inset-0 h-full w-full', rtl && '-scale-x-100')}>
        <defs>
          <linearGradient id="hero-path" x1="0" y1="0" x2="400" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="var(--mf-brand-blue)" />
            <stop offset="0.5" stopColor="var(--mf-brand-violet)" />
            <stop offset="1" stopColor="var(--mf-brand-rose)" />
          </linearGradient>
        </defs>
        {/* the episode: a sound wave */}
        {bars.map((h, i) => (
          <motion.rect
            key={i}
            x={40 + i * 8}
            y={150 - h / 2}
            width="4"
            height={h}
            rx="2"
            fill="url(#hero-path)"
            {...(reduce ? {} : { initial: { scaleY: 0.2 }, animate: { scaleY: 1 }, transition: { duration: 0.5, delay: 0.05 * i } })}
            style={{ transformOrigin: `${42 + i * 8}px 150px` }}
          />
        ))}
        {/* the line to the fork point, then three branches */}
        <motion.path d="M162 150 H215" stroke="url(#hero-path)" strokeWidth="3" strokeLinecap="round" {...draw(0.5)} />
        {ends.map((e, i) => (
          <motion.path
            key={e.y}
            d={`M215 150 C262 150 262 ${e.y} 310 ${e.y}`}
            stroke="url(#hero-path)"
            strokeWidth="3"
            strokeLinecap="round"
            {...draw(1 + i * 0.12)}
          />
        ))}
        <circle cx="215" cy="150" r="8" fill="var(--mf-canvas)" stroke="var(--mf-brand-violet)" strokeWidth="4" />
      </svg>

      {/* the episode chip, under the wave */}
      <motion.span
        {...appear(0.3)}
        className="absolute top-[64%] start-[10%] inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-small font-medium text-ink shadow-sm"
      >
        <Play className="size-3.5 text-brand-violet" />
        {t('welcome.hero.episode')}
      </motion.span>

      {/* where each branch leads */}
      {ends.map((e, i) => {
        const Icon = e.icon
        return (
          <motion.span
            key={e.y}
            {...appear(1.4 + i * 0.12)}
            style={{ top: `${(e.y / 300) * 100}%` }}
            className="absolute end-[3%] inline-flex -translate-y-1/2 items-center gap-2 rounded-full border border-line bg-surface py-1.5 ps-1.5 pe-3.5 text-small font-medium text-ink shadow-sm"
          >
            <span className={cn('grid size-7 place-items-center rounded-full bg-elevated', e.tone)}>
              <Icon className="size-4" />
            </span>
            {e.label}
          </motion.span>
        )
      })}
    </div>
  )
}
