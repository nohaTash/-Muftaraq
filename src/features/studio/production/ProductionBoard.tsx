import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import { productionStages, type ProductionStage } from '@/types/studio'
import { useStudioProjects } from './useStudioProjects'
import { productionStageLabels } from './productionStages'
import { ProjectCard } from './ProjectCard'

export function ProductionBoard({ workspaceId, onCreate }: { workspaceId: string; onCreate: () => void }) {
  const t = useT()
  const { projects, loading, error, reload, update } = useStudioProjects(workspaceId)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<ProductionStage | 'all'>('all')

  const visible = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase()
    return projects.filter((project) => {
      const matchesQuery = !normalized || `${project.title} ${project.description}`.toLocaleLowerCase().includes(normalized)
      return matchesQuery && (filter === 'all' || project.stage === filter)
    })
  }, [projects, query, filter])

  return (
    <section className="mt-8" aria-labelledby="production-board-title">
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="production-board-title" className="text-h3 font-semibold text-ink">{t('studio.production.boardTitle')}</h2>
          <p className="mt-1 text-small text-ink-muted">{t('studio.production.boardDescription')}</p>
        </div>
        <Button onClick={onCreate}>
          <Plus aria-hidden="true" />
          {t('studio.production.newProject')}
        </Button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-[minmax(12rem,1fr)_14rem]">
        <label className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <span className="sr-only">{t('studio.production.search')}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('studio.production.search')}
            className="min-h-11 w-full rounded-sm border border-line bg-surface ps-10 pe-3 text-body"
          />
        </label>
        <label className="flex flex-col gap-1 text-caption text-ink-muted">
          {t('studio.production.filter')}
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as ProductionStage | 'all')}
            className="min-h-11 rounded-sm border border-line bg-surface px-3 text-body text-ink"
          >
            <option value="all">{t('studio.production.allStages')}</option>
            {productionStages.map((stage) => <option key={stage} value={stage}>{t(productionStageLabels[stage])}</option>)}
          </select>
        </label>
      </div>

      {error ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-error/30 bg-error/10 p-3">
          <p role="alert" className="text-small text-error-ink">{t('studio.production.loadError')}</p>
          <Button size="sm" variant="secondary" onClick={() => void reload()}>{t('state.retry')}</Button>
        </div>
      ) : null}

      {loading ? (
        <p role="status" className="py-10 text-center text-small text-ink-muted">{t('state.loading')}</p>
      ) : projects.length === 0 ? (
        <div className="mt-6 rounded-md border border-dashed border-line-strong p-8 text-center">
          <h3 className="text-body font-semibold text-ink">{t('studio.production.emptyTitle')}</h3>
          <p className="mx-auto mt-1 max-w-prose text-small text-ink-muted">{t('studio.production.emptyBody')}</p>
          <Button className="mt-4" onClick={onCreate}>
            <Plus aria-hidden="true" />
            {t('studio.production.newProject')}
          </Button>
        </div>
      ) : visible.length === 0 ? (
        <p className="mt-6 rounded-md bg-elevated p-6 text-center text-small text-ink-muted">{t('studio.production.noMatches')}</p>
      ) : (
        <div className="mt-6 grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {productionStages
            .filter((stage) => filter === 'all' || stage === filter)
            .map((stage) => {
              const stageProjects = visible.filter((project) => project.stage === stage)
              if (!stageProjects.length && filter === 'all') return null
              return (
                <section key={stage} aria-labelledby={`stage-${stage}`} className="min-w-0 rounded-md bg-elevated/60 p-2.5">
                  <div className="mb-2 flex items-center justify-between gap-2 px-1">
                    <h3 id={`stage-${stage}`} className="text-small font-semibold text-ink">{t(productionStageLabels[stage])}</h3>
                    <span className="rounded-full bg-surface px-2 py-0.5 text-caption text-ink-muted">{stageProjects.length}</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {stageProjects.map((project) => (
                      <ProjectCard
                        key={project.id}
                        project={project}
                        onStageChange={(next) => update(project.id, { stage: next })}
                        onEdit={(changes) => update(project.id, changes)}
                      />
                    ))}
                  </div>
                </section>
              )
            })}
        </div>
      )}

    </section>
  )
}
