import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { CalendarClock, Eye } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import type { StudioProject } from '@/types/studio'
import { cn } from '@/utils/cn'
import { useLanguage } from '../connect/ProfileForm'
import { stationIndexOf, stations } from './stations'

const stationTint = ['var(--violet)', 'var(--periwinkle)', 'var(--turquoise)', 'var(--peach)', 'var(--violet)', 'var(--periwinkle)', 'var(--turquoise)']

type EpisodeRoadProps = {
  workspaceId: string
  loading: boolean
  /** Projects inside the date range. */
  inRange: StudioProject[]
  todayKey: string
}

/**
 * The episode road, as a quick summary: how many episodes stand at each stop (each stop opens
 * the library filtered to it), alerts only when something needs attention, and the episode
 * you worked on last. The full list lives in the episode library.
 */
export function EpisodeRoad({ workspaceId, loading, inRange, todayKey }: EpisodeRoadProps) {
  const tr = useT()
  const { t } = useLanguage()
  const library = paths.studio.section(workspaceId, 'content')
  const counts = stations.map((item) => inRange.filter((project) => item.stages.includes(project.stage)).length)
  const overdue = inRange.filter((p) => p.dueDate && p.dueDate < todayKey && p.stage !== 'distribution').length
  const inReview = inRange.filter((p) => p.stage === 'review').length
  const last = [...inRange].filter((p) => p.stage !== 'distribution').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
  const at = last ? stationIndexOf(last.stage) : -1

  return (
    <section aria-labelledby="road-title" className="rounded-lg border border-line bg-surface p-5 sm:p-6">
      <h2 id="road-title" className="text-h3 font-semibold text-ink">{tr('studio.road.title')}</h2>
      <p className="mt-1 text-small text-ink-muted">{tr('studio.road.hint')}</p>

      {/* The road: fits the page; each stop opens the library filtered to it. */}
      <ol className="relative mt-6 grid grid-cols-4 gap-y-5 sm:grid-cols-7">
        <span aria-hidden="true" className="brand-path absolute inset-x-[7%] top-[22px] hidden h-[3px] rounded-full opacity-70 sm:block" />
        {stations.map((item, i) => {
          const count = counts[i] ?? 0
          return (
            <li key={item.id} className="relative flex justify-center" style={{ '--tint': stationTint[i] } as CSSProperties}>
              <Link
                to={library + '?stage=' + item.stages.join(',')}
                aria-label={`${tr(item.label)}: ${loading ? '—' : count}`}
                className="pressable group flex flex-col items-center gap-2 rounded-md px-1 pb-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span
                  className={cn(
                    'flex size-11 items-center justify-center rounded-full border-[3px] text-body font-semibold tabular-nums transition-transform duration-200 group-hover:scale-105',
                    count > 0
                      ? 'border-[var(--tint)] bg-[color-mix(in_srgb,var(--tint)_22%,var(--mf-surface))] text-ink'
                      : 'border-line bg-surface text-ink-muted',
                  )}
                >
                  {loading ? '—' : count}
                </span>
                <span className="text-center text-small leading-snug text-ink-muted group-hover:text-ink">{tr(item.label)}</span>
              </Link>
            </li>
          )
        })}
      </ol>

      {/* Only what needs attention. */}
      {!loading && (overdue > 0 || inReview > 0) && (
        <div className="mt-5 flex flex-wrap gap-2">
          {overdue > 0 && (
            <p className="inline-flex items-center gap-2 rounded-full border border-error/30 bg-error/10 px-3 py-1.5 text-small text-error-ink">
              <CalendarClock aria-hidden="true" className="size-4" />
              {t('Overdue episodes: ', 'حلقات متأخرة عن موعدها: ')}<span className="font-semibold tabular-nums">{overdue}</span>
            </p>
          )}
          {inReview > 0 && (
            <Link
              to={library + '?stage=review'}
              className="pressable inline-flex items-center gap-2 rounded-full border border-warning/40 bg-warning/10 px-3 py-1.5 text-small text-warning-ink hover:underline"
            >
              <Eye aria-hidden="true" className="size-4" />
              {t('Waiting for review: ', 'بانتظار المراجعة: ')}<span className="font-semibold tabular-nums">{inReview}</span>
            </Link>
          )}
        </div>
      )}

      {/* Pick up where you left off. */}
      <div className="mt-6 border-t border-line pt-5">
        <h3 className="text-h4 font-semibold text-ink">{t('The episode you worked on last', 'آخر حلقة اشتغلتي عليها')}</h3>
        {loading ? (
          <p role="status" className="py-4 text-small text-ink-muted">{tr('state.loading')}</p>
        ) : last ? (
          <div className="mt-3 flex flex-wrap items-center gap-4 rounded-md bg-elevated p-4">
            <div className="min-w-0 flex-1">
              <p className="truncate text-body font-semibold text-ink">{last.title}</p>
              {last.dueDate && (
                <p className={cn('mt-1 inline-flex items-center gap-1 text-caption', last.dueDate < todayKey ? 'text-error-ink' : 'text-ink-muted')}>
                  <CalendarClock className="size-3.5" aria-hidden="true" />
                  <time dateTime={last.dueDate} className="tabular-nums">{last.dueDate}</time>
                </p>
              )}
            </div>
            <MiniRoad at={at} label={tr(stations[at]?.label ?? 'studio.road.idea')} />
            <ButtonLink size="sm" to={`${paths.studio.section(workspaceId, 'production')}?episode=${encodeURIComponent(last.id)}`}>
              {t('Continue preparing', 'كمّل التجهيز')}
            </ButtonLink>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md bg-elevated p-4 text-small text-ink-muted">
            {t('No episodes in this period yet.', 'ما فيه حلقات في هالفترة للحين.')}
            <ButtonLink size="sm" variant="secondary" to={library}>{t('Go to the episode library', 'روح لمكتبة الحلقات')}</ButtonLink>
          </div>
        )}
      </div>
    </section>
  )
}

/** Where one episode stands: seven dots, filled up to its current stop. */
function MiniRoad({ at, label }: { at: number; label: string }) {
  const t = useT()
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="relative flex items-center gap-[10px]">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-line" />
        <span
          className="brand-path absolute start-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full"
          style={{ width: `calc(${(at / (stations.length - 1)) * 100}%)` }}
        />
        {stations.map((item, i) => (
          <span
            key={item.id}
            className={cn(
              'relative rounded-full',
              i === at ? 'size-3 border-2 border-brand-violet bg-canvas' : 'size-2',
              i < at ? 'bg-brand-violet' : i > at ? 'bg-line' : '',
            )}
          />
        ))}
      </span>
      <span className="min-w-24 text-small text-ink">
        <span className="sr-only">{t('studio.road.currentStop')}: </span>
        {label}
      </span>
    </span>
  )
}
