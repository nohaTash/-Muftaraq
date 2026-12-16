import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import type { CreateStudioProject, ProjectPriority, StudioProject } from '@/types/studio'

type ProjectFormDialogProps = {
  open: boolean
  project?: StudioProject
  onClose: () => void
  onSave: (input: CreateStudioProject) => Promise<void>
}

export function ProjectFormDialog({ open, project, onClose, onSave }: ProjectFormDialogProps) {
  const t = useT()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.querySelector('form')?.reset()
      setFailed(false)
      dialog.showModal()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const priority = data.get('priority') as ProjectPriority
    const dueDate = String(data.get('dueDate') ?? '')
    setSaving(true)
    setFailed(false)
    try {
      await onSave({
        title: String(data.get('title') ?? ''),
        description: String(data.get('description') ?? ''),
        priority,
        dueDate: dueDate || null,
      })
      onClose()
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="project-dialog-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!saving) onClose()
      }}
      className="w-[min(94vw,36rem)] rounded-lg border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-scrim"
    >
      <form onSubmit={submit} className="flex flex-col gap-5 p-5 sm:p-6">
        <div>
          <h2 id="project-dialog-title" className="text-h3 font-semibold">
            {project ? t('studio.production.editProject') : t('studio.production.newProject')}
          </h2>
          <p className="mt-1 text-small text-ink-muted">{t('studio.production.formHint')}</p>
        </div>

        <label className="flex flex-col gap-1.5 text-small font-medium">
          {t('studio.production.title')}
          <input
            name="title"
            required
            pattern=".*\S.*"
            maxLength={120}
            defaultValue={project?.title ?? ''}
            className="min-h-11 rounded-sm border border-line bg-canvas px-3 text-body"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-small font-medium">
          {t('studio.production.description')}
          <textarea
            name="description"
            rows={3}
            maxLength={2000}
            defaultValue={project?.description ?? ''}
            className="rounded-sm border border-line bg-canvas px-3 py-2 text-body"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-small font-medium">
            {t('studio.production.priority')}
            <select
              name="priority"
              defaultValue={project?.priority ?? 'normal'}
              className="min-h-11 rounded-sm border border-line bg-canvas px-3 text-body"
            >
              <option value="low">{t('studio.production.priority.low')}</option>
              <option value="normal">{t('studio.production.priority.normal')}</option>
              <option value="high">{t('studio.production.priority.high')}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-small font-medium">
            {t('studio.production.dueDate')}
            <input
              name="dueDate"
              type="date"
              defaultValue={project?.dueDate ?? ''}
              className="min-h-11 rounded-sm border border-line bg-canvas px-3 text-body"
            />
          </label>
        </div>

        {failed ? (
          <p role="alert" className="text-small text-error-ink">
            {t('studio.production.saveError')}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? t('state.loading') : t('common.save')}
          </Button>
        </div>
      </form>
    </dialog>
  )
}
