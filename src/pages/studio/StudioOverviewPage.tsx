import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Activity, AudioLines, CalendarClock, CircleCheck, FolderKanban, ListChecks, Plus } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button, ButtonLink } from '@/components/ui/Button'
import { DashboardKpiCard } from '@/features/studio/dashboard/DashboardKpiCard'
import { DashboardPanel } from '@/features/studio/dashboard/DashboardPanel'
import { InteractiveBarChart } from '@/features/studio/dashboard/InteractiveBarChart'
import { RecentProjectActivity } from '@/features/studio/dashboard/RecentProjectActivity'
import { ProjectFormDialog } from '@/features/studio/production/ProjectFormDialog'
import { productionStages, type ProductionStage, type ProjectPriority } from '@/types/studio'
import { productionStageLabels } from '@/features/studio/production/productionStages'
import { useStudioProjects } from '@/features/studio/production/useStudioProjects'
import { useT } from '@/hooks/useT'
import { useStudioLocation } from '@/layouts/studio/useStudioLocation'
import { paths } from '@/routes/paths'
import { seedWorkspaces } from '@/data/seed/workspaces'
import { usePreferences } from '@/stores/preferencesStore'

type Period = '30' | '90' | 'all'

export default function StudioOverviewPage() {
  const t = useT()
  const locale = usePreferences((state) => state.locale)
  const { workspaceId, workspace } = useStudioLocation()
  const navigate = useNavigate()
  const { projects, loading, error, reload, create, loadDemo } = useStudioProjects(workspaceId)
  const [period, setPeriod] = useState<Period>('30')
  const [stageFilter, setStageFilter] = useState<ProductionStage | null>(null)
  const [priorityFilter, setPriorityFilter] = useState<ProjectPriority | null>(null)
  const [creating, setCreating] = useState(false)
  const [loadingDemo, setLoadingDemo] = useState(false)

  const dateCutoff = useMemo(() => {
    if (period === 'all') return null
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - Number(period))
    return cutoff
  }, [period])
  const withinDateRange = projects.filter(
    (project) => !dateCutoff || new Date(project.createdAt) >= dateCutoff,
  )

  const filtered = withinDateRange.filter(
    (project) =>
      (!stageFilter || project.stage === stageFilter) &&
      (!priorityFilter || project.priority === priorityFilter),
  )

  const today = new Date()
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const active = filtered.filter((project) => project.stage !== 'distribution').length
  const inReview = filtered.filter((project) => project.stage === 'review').length
  const overdue = filtered.filter(
    (project) => project.dueDate && project.dueDate < todayKey && project.stage !== 'distribution',
  ).length
  const stageItems = productionStages.map((stage) => ({
    id: stage,
    label: t(productionStageLabels[stage]),
    value: withinDateRange.filter((project) => project.stage === stage).length,
  }))
  const priorityItems = (['high', 'normal', 'low'] as const).map((priority) => ({
    id: priority,
    label: t(`studio.production.priority.${priority}`),
    value: withinDateRange.filter((project) => project.priority === priority).length,
  }))
  const activity = projects
    .filter((project) => !dateCutoff || new Date(project.updatedAt) >= dateCutoff)
    .filter(
      (project) =>
        (!stageFilter || project.stage === stageFilter) &&
        (!priorityFilter || project.priority === priorityFilter),
    )
    .slice(0, 6)

  const chooseStage = (id: string) => setStageFilter((current) => (current === id ? null : (id as ProductionStage)))
  const choosePriority = (id: string) => setPriorityFilter((current) => (current === id ? null : (id as ProjectPriority)))

  const handleDemoLoad = async () => {
    setLoadingDemo(true)
    try {
      await loadDemo(locale)
    } catch {
      // The shared data hook exposes the failure in the dashboard's error state.
    } finally {
      setLoadingDemo(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-4">
      <header className="flex flex-col gap-3 border-b border-line pb-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-accent-soft px-2.5 py-1 text-caption font-medium text-accent-ink">
              {t('studio.dashboard.eyebrow')}
            </span>
            {workspace?.demo ? (
              <span className="rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-caption font-medium text-warning-ink">
                {t('studio.demoFictional')}
              </span>
            ) : null}
          </div>
          <PageHeader title={t('screen.ST-01.title')} description={t('studio.dashboard.intro')} />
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
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" />
            {t('studio.production.newProject')}
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-small text-ink-muted">{t('studio.dashboard.dataProvenance')}</p>
        <label className="flex min-h-10 items-center gap-2 text-small text-ink-muted">
          <CalendarClock className="size-4" aria-hidden="true" />
          <span>{t('studio.production.dateRange')}</span>
          <select
            aria-label={t('studio.production.dateRange')}
            value={period}
            onChange={(event) => setPeriod(event.target.value as Period)}
            className="min-h-10 rounded-sm border border-line bg-surface px-2 text-small text-ink"
          >
            <option value="30">{t('studio.production.last30Days')}</option>
            <option value="90">{t('studio.production.last90Days')}</option>
            <option value="all">{t('studio.production.allTime')}</option>
          </select>
        </label>
      </div>

      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-error/30 bg-error/10 p-3">
          <p role="alert" className="text-small text-error-ink">{t('studio.production.loadError')}</p>
          <Button size="sm" variant="secondary" onClick={() => void reload()}>{t('state.retry')}</Button>
        </div>
      ) : null}

      {workspace?.demo && projects.every(project => project.opportunityId) && !loading ? (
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

      {(stageFilter || priorityFilter) ? (
        <div className="flex flex-wrap items-center gap-2" aria-live="polite">
          <span className="text-small text-ink-muted">{t('studio.dashboard.filteredBy')}</span>
          {stageFilter ? <FilterChip label={t(productionStageLabels[stageFilter])} onClear={() => setStageFilter(null)} /> : null}
          {priorityFilter ? <FilterChip label={t(`studio.production.priority.${priorityFilter}`)} onClear={() => setPriorityFilter(null)} /> : null}
          <Button size="sm" variant="ghost" onClick={() => { setStageFilter(null); setPriorityFilter(null) }}>
            {t('studio.dashboard.clearFilters')}
          </Button>
        </div>
      ) : null}

      <section aria-label={t('studio.production.kpis')} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardKpiCard icon={<FolderKanban className="size-5" aria-hidden="true" />} label={t('studio.production.totalProjects')} value={loading ? '—' : filtered.length} />
        <DashboardKpiCard icon={<ListChecks className="size-5" aria-hidden="true" />} label={t('studio.production.activeProjects')} value={loading ? '—' : active} />
        <DashboardKpiCard icon={<CircleCheck className="size-5" aria-hidden="true" />} label={t('studio.production.pendingReview')} value={loading ? '—' : inReview} />
        <DashboardKpiCard icon={<CalendarClock className="size-5" aria-hidden="true" />} label={t('studio.production.overdue')} value={loading ? '—' : overdue} />
      </section>

      <section className="grid items-start gap-4 xl:grid-cols-12">
        <DashboardPanel
          title={t('studio.production.stageDistribution')}
          description={t('studio.dashboard.stageChartHint')}
          className={withinDateRange.length ? 'xl:col-span-7 xl:row-span-2' : 'xl:col-span-7'}
        >
          {loading ? (
            <LoadingState />
          ) : (
            <InteractiveBarChart
              items={stageItems}
              selectedId={stageFilter}
              onSelect={chooseStage}
              emptyLabel={t('studio.dashboard.noProductionData')}
            />
          )}
        </DashboardPanel>

        <DashboardPanel
          title={t('studio.dashboard.priorityChartTitle')}
          description={t('studio.dashboard.priorityChartHint')}
          className="xl:col-span-5"
        >
          {loading ? (
            <LoadingState />
          ) : (
            <InteractiveBarChart
              items={priorityItems}
              selectedId={priorityFilter}
              onSelect={choosePriority}
              emptyLabel={t('studio.dashboard.noProductionData')}
            />
          )}
        </DashboardPanel>

        <DashboardPanel title={t('studio.dashboard.quickActionsTitle')} className="studio-actions xl:col-span-5 xl:col-start-8">
          <div className="grid gap-2 sm:grid-cols-2">
            <QuickAction
              icon={<Plus aria-hidden="true" />}
              title={t('studio.production.newProject')}
              description={t('studio.dashboard.createProjectHint')}
              onClick={() => setCreating(true)}
            />
            <QuickActionLink
              icon={<Activity aria-hidden="true" />}
              title={t('studio.production.pageTitle')}
              description={t('studio.dashboard.openProductionHint')}
              to={paths.studio.section(workspaceId, 'production')}
            />
            <QuickActionLink
              icon={<AudioLines aria-hidden="true" />}
              title={t('nav.studio.content')}
              description={t('studio.dashboard.moduleNotReady')}
              to={paths.studio.section(workspaceId, 'content')}
              planned
            />
            <QuickActionLink
              icon={<CircleCheck aria-hidden="true" />}
              title={t('nav.studio.analytics')}
              description={t('studio.dashboard.moduleNotReady')}
              to={paths.studio.section(workspaceId, 'analytics')}
              planned
            />
          </div>
        </DashboardPanel>

        <DashboardPanel
          title={t('studio.dashboard.recentActivityTitle')}
          description={t('studio.dashboard.recentActivityHint')}
          action={
            <ButtonLink size="sm" variant="secondary" to={paths.studio.section(workspaceId, 'production')}>
              {t('studio.production.viewAll')}
            </ButtonLink>
          }
          className={withinDateRange.length ? 'xl:col-span-12' : 'xl:col-span-7 xl:col-start-1 xl:row-start-2'}
        >
          {loading ? <LoadingState /> : (
            <RecentProjectActivity projects={activity} emptyLabel={t('studio.dashboard.noActivity')} />
          )}
        </DashboardPanel>
      </section>

      <div className="flex items-start gap-3 rounded-md border border-line bg-elevated/60 p-4 text-small text-ink-muted">
        <Activity className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>{t('studio.dashboard.analyticsDisclaimer')}</p>
      </div>

      <ProjectFormDialog open={creating} onClose={() => setCreating(false)} onSave={async input => {
        const project = await create(input)
        navigate(paths.studio.section(workspaceId,'production')+'?episode='+project.id)
      }} />
    </div>
  )
}

function LoadingState() {
  const t = useT()
  return <p role="status" className="py-8 text-center text-small text-ink-muted">{t('state.loading')}</p>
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

function QuickAction({ icon, title, description, onClick }: { icon: React.ReactNode; title: string; description: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-20 items-start gap-3 rounded-sm border border-line bg-surface p-3 text-start hover:border-line-strong hover:bg-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-accent-soft text-accent-ink">{icon}</span>
      <span>
        <span className="block text-small font-semibold text-ink">{title}</span>
        <span className="mt-1 block text-caption text-ink-muted">{description}</span>
      </span>
    </button>
  )
}

function QuickActionLink({
  icon,
  title,
  description,
  to,
  planned = false,
}: {
  icon: React.ReactNode
  title: string
  description: string
  to: string
  planned?: boolean
}) {
  const t = useT()
  return (
    <ButtonLink
      to={to}
      variant="secondary"
      className="min-h-20 justify-start whitespace-normal p-3 text-start"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-elevated text-ink-muted">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-small font-semibold text-ink">{title}</span>
        <span className="mt-1 block text-caption text-ink-muted">{description}</span>
      </span>
      {planned ? <span className="rounded-full bg-elevated px-2 py-1 text-caption text-ink-muted">{t('studio.nav.planned')}</span> : null}
    </ButtonLink>
  )
}
