import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { CalendarClock, Sparkles } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import type { ProjectPriority, StudioProject } from '@/types/studio'
import { cn } from '@/utils/cn'
import { stationIndexOf, stations, type StationId } from './stations'

const stationTint = ['var(--violet)', 'var(--periwinkle)', 'var(--turquoise)', 'var(--peach)', 'var(--violet)', 'var(--periwinkle)', 'var(--turquoise)']
const priorityTint: Record<ProjectPriority, string> = { high: 'var(--peach)', normal: 'var(--periwinkle)', low: 'var(--turquoise)' }

type Kpi = { label: string; value: number | string }

type EpisodeRoadProps = {
  workspaceId: string
  loading: boolean
  /** Projects inside the date range — drive the station counts. */
  inRange: StudioProject[]
  /** Projects after station + priority filters — drive the list. */
  visible: StudioProject[]
  kpis: Kpi[]
  station: StationId | null
  onStation: (id: StationId) => void
  priority: ProjectPriority | null
  onPriority: (id: ProjectPriority) => void
  todayKey: string
}

/** The episode road: seven stops, real counts, and the episodes travelling on it. */
export function EpisodeRoad(props: EpisodeRoadProps) {
  const { workspaceId, loading, inRange, visible, kpis, station, onStation, priority, onPriority, todayKey } = props
  const t = useT()
  const locale = usePreferences((s) => s.locale)

  const counts = stations.map((item) => inRange.filter((project) => item.stages.includes(project.stage)).length)
  const recent = [...visible].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 8)

  return (
    <section aria-labelledby="road-title" className="rounded-lg border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 id="road-title" className="text-h3 font-semibold text-ink">{t('studio.road.title')}</h2>
          <p className="mt-1 text-small text-ink-muted">{t('studio.road.hint')}</p>
        </div>
        <dl aria-label={t('studio.production.kpis')} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="rounded-md bg-elevated px-3 py-2">
              <dt className="text-caption text-ink-muted">{kpi.label}</dt>
              <dd className="text-h3 font-semibold leading-tight text-ink tabular-nums">{kpi.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* The road */}
      <div className="-mx-2 mt-6 overflow-x-auto px-2 pb-2">
        <ol className="relative grid min-w-[640px] grid-cols-7">
          <span aria-hidden="true" className="brand-path absolute inset-x-[7%] top-[22px] h-[3px] rounded-full opacity-70" />
          {stations.map((item, i) => {
            const count = counts[i] ?? 0
            const pressed = station === item.id
            return (
              <li key={item.id} className="relative flex justify-center" style={{ '--tint': stationTint[i] } as CSSProperties}>
                <button
                  type="button"
                  aria-pressed={pressed}
                  aria-label={`${t(item.label)}: ${loading ? '—' : count}`}
                  onClick={() => onStation(item.id)}
                  className="pressable group flex flex-col items-center gap-2 rounded-md px-1 pb-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span
                    className={cn(
                      'flex size-11 items-center justify-center rounded-full border-[3px] text-body font-semibold tabular-nums transition-[transform,box-shadow] duration-200',
                      count > 0
                        ? 'border-[var(--tint)] bg-[color-mix(in_srgb,var(--tint)_22%,var(--mf-surface))] text-ink'
                        : 'border-line bg-surface text-ink-muted',
                      pressed ? 'scale-110 shadow-[0_0_0_4px_color-mix(in_srgb,var(--tint)_30%,transparent)]' : 'group-hover:scale-105',
                    )}
                  >
                    {loading ? '—' : count}
                  </span>
                  <span className={cn('text-center text-small leading-snug', pressed ? 'font-semibold text-ink' : 'text-ink-muted group-hover:text-ink')}>
                    {t(item.label)}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>

      {/* The coming agent — stated as planned, not a control. */}
      <p className="mt-3 flex items-start gap-2 rounded-md border border-dashed border-line px-3 py-2 text-small text-ink-muted">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-ai-ink" aria-hidden="true" />
        <span className="flex-1">{t('studio.road.agent')}</span>
        <span className="shrink-0 rounded-full bg-elevated px-2 py-0.5 text-caption">{t('studio.nav.planned')}</span>
      </p>

      {/* Episodes on the road */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-h4 font-semibold text-ink">{t('studio.road.episodes')}</h3>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('studio.dashboard.priorityChartTitle')}>
          {(['high', 'normal', 'low'] as const).map((id) => {
            const value = inRange.filter((project) => project.priority === id).length
            return (
              <button
                key={id}
                type="button"
                aria-pressed={priority === id}
                onClick={() => onPriority(id)}
                style={{ '--tint': priorityTint[id] } as CSSProperties}
                className={cn(
                  'pressable inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-small',
                  priority === id
                    ? 'border-[var(--tint)] bg-[color-mix(in_srgb,var(--tint)_18%,var(--mf-surface))] font-semibold text-ink'
                    : 'border-line text-ink-muted hover:bg-elevated hover:text-ink',
                )}
              >
                <span aria-hidden="true" className="size-2 rounded-full bg-[var(--tint)]" />
                {t(`studio.production.priority.${id}`)}
                <span className="tabular-nums">{value}</span>
              </button>
            )
          })}
        </div>
      </div>

      {loading ? (
        <p role="status" className="py-8 text-center text-small text-ink-muted">{t('state.loading')}</p>
      ) : recent.length === 0 ? (
        <p className="mt-3 rounded-md bg-elevated p-4 text-small text-ink-muted">{t('studio.road.empty')}</p>
      ) : (
        <ol className="mt-3 divide-y divide-line">
          {recent.map((project) => {
            const at = stationIndexOf(project.stage)
            const overdue = !!project.dueDate && project.dueDate < todayKey && project.stage !== 'distribution'
            return (
              <li key={project.id}>
                <Link
                  to={`${paths.studio.section(workspaceId, 'production')}?episode=${encodeURIComponent(project.id)}`}
                  className="pressable -mx-2 grid gap-3 rounded-md px-2 py-3 hover:bg-elevated sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-2 shrink-0 rounded-full"
                        style={{ background: priorityTint[project.priority] }}
                      />
                      <span className="truncate text-body font-semibold text-ink">{project.title}</span>
                    </span>
                    {project.dueDate ? (
                      <span className={cn('mt-1 inline-flex items-center gap-1 text-caption', overdue ? 'text-error-ink' : 'text-ink-muted')}>
                        <CalendarClock className="size-3.5" aria-hidden="true" />
                        {overdue ? t('studio.production.overdue') + ' · ' : ''}
                        {new Date(project.dueDate).toLocaleDateString(locale)}
                      </span>
                    ) : null}
                  </span>
                  <MiniRoad at={at} label={t(stations[at]?.label ?? 'studio.road.idea')} />
                </Link>
              </li>
            )
          })}
        </ol>
      )}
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
