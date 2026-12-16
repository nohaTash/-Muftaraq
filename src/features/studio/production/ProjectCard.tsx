import { Link } from 'react-router'
import { paths } from '@/routes/paths'
import { DEMO_WORKSPACE_ID } from '@/data/seed/studioDemo'
import { useState } from 'react'
import { CalendarDays, PencilLine } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import { productionStages } from '@/types/studio'
import type { ProductionStage, StudioProject } from '@/types/studio'
import { productionStageLabels } from './productionStages'
import { ProjectFormDialog } from './ProjectFormDialog'

type ProjectCardProps = {
  project: StudioProject
  onStageChange: (stage: ProductionStage) => Promise<void>
  onEdit: (changes: { title: string; description: string; priority: StudioProject['priority']; dueDate: string | null }) => Promise<void>
}

export function ProjectCard({ project, onStageChange, onEdit }: ProjectCardProps) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [failed, setFailed] = useState(false)

  const changeStage = async (stage: ProductionStage) => {
    setUpdating(true)
    setFailed(false)
    try {
      await onStageChange(stage)
    } catch {
      setFailed(true)
    } finally {
      setUpdating(false)
    }
  }

  return (
    <article className="rounded-md border border-line bg-surface p-3 shadow-sm">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-body font-semibold text-ink">{project.title}</h3>
          {project.description ? <p className="mt-1 line-clamp-3 text-small text-ink-muted">{project.description}</p> : null}
        </div>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`${t('studio.production.editProject')}: ${project.title}`}
          onClick={() => setEditing(true)}
        >
          <PencilLine aria-hidden="true" />
        </Button>
      </div>

      {project.opportunityId && project.workspaceId === DEMO_WORKSPACE_ID && (
        <Link className="text-small text-accent-ink underline" to={paths.studio.section(project.workspaceId, 'opportunities') + '?idea=' + encodeURIComponent(project.opportunityId)}>
          {t('nav.studio.opportunities')}
        </Link>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-caption text-ink-muted">
        <span className="rounded-full bg-elevated px-2 py-1">{t(`studio.production.priority.${project.priority}`)}</span>
        {project.dueDate ? (
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            <time dateTime={project.dueDate}>{project.dueDate}</time>
          </span>
        ) : null}
      </div>

      <label className="mt-3 flex flex-col gap-1 text-caption text-ink-muted">
        {t('studio.production.moveTo')}
        <select
          aria-label={`${t('studio.production.moveTo')}: ${project.title}`}
          value={project.stage}
          disabled={updating}
          onChange={(event) => void changeStage(event.target.value as ProductionStage)}
          className="min-h-10 rounded-sm border border-line bg-canvas px-2 text-small text-ink disabled:opacity-60"
        >
          {productionStages.map((stage) => (
            <option key={stage} value={stage}>{t(productionStageLabels[stage])}</option>
          ))}
        </select>
      </label>

      {failed ? <p role="alert" className="mt-2 text-caption text-error-ink">{t('studio.production.saveError')}</p> : null}

      <ProjectFormDialog
        open={editing}
        project={project}
        onClose={() => setEditing(false)}
        onSave={async (changes) => {
          await onEdit(changes)
          setEditing(false)
        }}
      />
    </article>
  )
}
