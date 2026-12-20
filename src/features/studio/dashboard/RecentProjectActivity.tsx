import { Clock3, FolderKanban } from 'lucide-react'
import { usePreferences } from '@/stores/preferencesStore'
import { useT } from '@/hooks/useT'
import type { StudioProject } from '@/types/studio'
import { productionStageLabels } from '@/features/studio/production/productionStages'

export function RecentProjectActivity({ projects, emptyLabel }: { projects: StudioProject[]; emptyLabel: string }) {
  const t = useT()
  const locale = usePreferences((state) => state.locale)

  if (projects.length === 0) {
    return <p className="rounded-sm bg-elevated p-4 text-small text-ink-muted">{emptyLabel}</p>
  }

  return (
    <ol className="divide-y divide-line">
      {projects.map((project) => (
        <li key={project.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-elevated text-ink-muted">
            <FolderKanban className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-small font-medium text-ink">{project.title}</p>
            <p className="mt-0.5 text-caption text-ink-muted">
              {t('studio.dashboard.projectUpdated')} · {t(productionStageLabels[project.stage])}
            </p>
          </div>
          <time dateTime={project.updatedAt} className="inline-flex shrink-0 items-center gap-1 text-caption text-ink-muted">
            <Clock3 className="size-3.5" aria-hidden="true" />
            {new Date(project.updatedAt).toLocaleDateString(locale)}
          </time>
        </li>
      ))}
    </ol>
  )
}
