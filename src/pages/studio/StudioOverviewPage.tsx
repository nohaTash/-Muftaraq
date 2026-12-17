import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Activity, CalendarClock, CircleCheck, Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EpisodeRoad } from '@/features/studio/overview/EpisodeRoad'
import { StudioMap } from '@/features/studio/overview/StudioMap'
import { stations, type StationId } from '@/features/studio/overview/stations'
import { ProjectFormDialog } from '@/features/studio/production/ProjectFormDialog'
import type { ProjectPriority } from '@/types/studio'
import { useStudioProjects } from '@/features/studio/production/useStudioProjects'
import { useT } from '@/hooks/useT'
import { useStudioLocation } from '@/layouts/studio/useStudioLocation'
import { paths } from '@/routes/paths'
import { seedWorkspaces } from '@/data/seed/workspaces'
import { usePreferences } from '@/stores/preferencesStore'

type Period = '30' | '90' | 'all'

/**
 * Studio home. Top: the crossroads — three ways into a new episode (audience,
 * own idea, guest) that meet in one episode. Below: the episode road — where every
 * saved project stands, with real counts only.
 */
export default function StudioOverviewPage() {
  const t = useT()
  const locale = usePreferences((state) => state.locale)
  const { workspaceId, workspace } = useStudioLocation()
  const navigate = useNavigate()
  const { projects, loading, error, reload, create, loadDemo } = useStudioProjects(workspaceId)
  const [period, setPeriod] = useState<Period>('30')
  const [stationFilter, setStationFilter] = useState<StationId | null>(null)
  const [priorityFilter, setPriorityFilter] = useState<ProjectPriority | null>(null)
  const [creating, setCreating] = useState(false)
  const [loadingDemo, setLoadingDemo] = useState(false)

  const dateCutoff = useMemo(() => {
    if (period === 'all') return null
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - Number(period))
    return cutoff
  }, [period])
  const inRange = projects.filter((project) => !dateCutoff || new Date(project.createdAt) >= dateCutoff)

  const stationStages = stations.find((item) => item.id === stationFilter)?.stages
  const filtered = inRange.filter(
    (project) =>
      (!stationStages || stationStages.includes(project.stage)) &&
      (!priorityFilter || project.priority === priorityFilter),
  )

  const today = new Date()
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const active = filtered.filter((project) => project.stage !== 'distribution').length
  const inReview = filtered.filter((project) => project.stage === 'review').length
  const overdue = filtered.filter(
    (project) => project.dueDate && project.dueDate < todayKey && project.stage !== 'distribution',
  ).length
  const show = (value: number) => (loading ? '—' : value)
  const kpis = [
    { label: t('studio.production.totalProjects'), value: show(filtered.length) },
    { label: t('studio.production.activeProjects'), value: show(active) },
    { label: t('studio.production.pendingReview'), value: show(inReview) },
    { label: t('studio.production.overdue'), value: show(overdue) },
  ]

  const chooseStation = (id: StationId) => setStationFilter((current) => (current === id ? null : id))
  const choosePriority = (id: ProjectPriority) => setPriorityFilter((current) => (current === id ? null : id))
  const stationLabel = stations.find((item) => item.id === stationFilter)?.label

  const handleDemoLoad = async () => {
    setLoadingDemo(true)
    try {
      await loadDemo(locale)
    } catch {
      // The shared data hook exposes the failure in the error state below.
    } finally {
      setLoadingDemo(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-5">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="text-h3 font-semibold text-ink">{t('screen.ST-01.title')}</h1>
          <span className="rounded-full bg-accent-soft px-2.5 py-1 text-caption font-medium text-accent-ink">
            {t('studio.dashboard.eyebrow')}
          </span>
          {workspace?.demo ? (
            <span className="rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-caption font-medium text-warning-ink">
              {t('studio.demoFictional')}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 items-center gap-2 rounded-sm border border-line bg-surface px-3 text-small text-ink-muted">
            <span>{t('studio.dashboard.workspaceFilter')}</span>
            <select
              aria-label={t('studio.dashboard.workspaceFilter')}
              value={workspaceId}
              onChange={(event) => navigate(paths.studio.section(event.target.value, 'overview'))}
              className="max-w-48 bg-transparent font-medium text-ink"
            >
              {seedWorkspaces.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name[locale]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2 rounded-sm border border-line bg-surface px-3 text-small text-ink-muted">
            <CalendarClock className="size-4" aria-hidden="true" />
            <span>{t('studio.production.dateRange')}</span>
            <select
              aria-label={t('studio.production.dateRange')}
              value={period}
              onChange={(event) => setPeriod(event.target.value as Period)}
              className="bg-transparent font-medium text-ink"
            >
              <option value="30">{t('studio.production.last30Days')}</option>
              <option value="90">{t('studio.production.last90Days')}</option>
              <option value="all">{t('studio.production.allTime')}</option>
            </select>
          </label>
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" />
            {t('studio.production.newProject')}
          </Button>
        </div>
      </header>

      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-error/30 bg-error/10 p-3">
          <p role="alert" className="text-small text-error-ink">{t('studio.production.loadError')}</p>
          <Button size="sm" variant="secondary" onClick={() => void reload()}>{t('state.retry')}</Button>
        </div>
      ) : null}

      {workspace?.demo && projects.every((project) => project.opportunityId) && !loading ? (
        <section className="flex flex-col gap-3 rounded-md border border-warning/40 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-small font-semibold text-ink">{t('studio.demoEmptyTitle')}</h2>
            <p className="mt-1 text-small text-ink-muted">{t('studio.demoEmptyBody')}</p>
          </div>
          <Button variant="secondary" onClick={() => void handleDemoLoad()} disabled={loadingDemo}>
            <CircleCheck aria-hidden="true" />
            {loadingDemo ? t('state.loading') : t('studio.loadDemoData')}
          </Button>
        </section>
      ) : null}

      <StudioMap
        workspaceId={workspaceId}
        activeCount={loading ? null : inRange.filter((project) => project.stage !== 'distribution').length}
      />

      {stationFilter || priorityFilter ? (
        <div className="flex flex-wrap items-center gap-2" aria-live="polite">
          <span className="text-small text-ink-muted">{t('studio.dashboard.filteredBy')}</span>
          {stationLabel ? <FilterChip label={t(stationLabel)} onClear={() => setStationFilter(null)} /> : null}
          {priorityFilter ? <FilterChip label={t(`studio.production.priority.${priorityFilter}`)} onClear={() => setPriorityFilter(null)} /> : null}
          <Button size="sm" variant="ghost" onClick={() => { setStationFilter(null); setPriorityFilter(null) }}>
            {t('studio.dashboard.clearFilters')}
          </Button>
        </div>
      ) : null}

      <EpisodeRoad
        workspaceId={workspaceId}
        loading={loading}
        inRange={inRange}
        visible={filtered}
        kpis={kpis}
        station={stationFilter}
        onStation={chooseStation}
        priority={priorityFilter}
        onPriority={choosePriority}
        todayKey={todayKey}
      />

      <div className="flex items-start gap-3 text-caption text-ink-muted">
        <Activity className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>{t('studio.dashboard.dataProvenance')} {t('studio.dashboard.analyticsDisclaimer')}</p>
      </div>

      <ProjectFormDialog open={creating} onClose={() => setCreating(false)} onSave={async (input) => {
        const project = await create(input)
        navigate(paths.studio.section(workspaceId, 'production') + '?episode=' + project.id)
      }} />
    </div>
  )
}

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex min-h-9 items-center gap-2 rounded-full border border-line bg-surface px-3 text-small text-ink hover:bg-elevated"
    >
      {label}<span aria-label={t('studio.dashboard.removeFilter')}>×</span>
    </button>
  )
}
