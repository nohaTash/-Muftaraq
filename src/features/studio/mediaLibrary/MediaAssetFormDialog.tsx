import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import type { StudioMediaAsset, StudioMediaInput } from '@/types/studioMedia'

type MediaAssetFormDialogProps = {
  open: boolean
  asset?: StudioMediaAsset
  onClose: () => void
  onSave: (input: StudioMediaInput) => Promise<void>
}

export function MediaAssetFormDialog({ open, asset, onClose, onSave }: MediaAssetFormDialogProps) {
  const t = useT()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      setFailed(false)
      dialog.showModal()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const selected = data.get('file')
    const file = selected instanceof File && selected.size > 0 ? selected : undefined
    const input: StudioMediaInput = {
      title: String(data.get('title') ?? ''),
      description: String(data.get('description') ?? ''),
      category: String(data.get('category') ?? ''),
      tags: String(data.get('tags') ?? '').split(/[,،]/).map((tag) => tag.trim()).filter(Boolean),
      sourceRights: String(data.get('sourceRights') ?? ''),
      sourceUrl: String(data.get('sourceUrl') ?? ''),
      file,
    }
    setSaving(true)
    setFailed(false)
    try {
      await onSave(input)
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
      aria-labelledby="media-form-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="w-[min(94vw,42rem)] max-h-[90dvh] overflow-y-auto rounded-lg border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-scrim"
    >
      <form onSubmit={submit} className="flex flex-col gap-4 p-5 sm:p-6">
        <div>
          <h2 id="media-form-title" className="text-h3 font-semibold">
            {asset ? t('studio.media.editTitle') : t('studio.media.addTitle')}
          </h2>
          <p className="mt-1 text-small text-ink-muted">{t('studio.media.formHint')}</p>
        </div>

        <label className="flex flex-col gap-1.5 text-small font-medium">
          {t('studio.media.file')}
          <input
            name="file"
            type="file"
            accept="audio/*,video/*"
            required={!asset}
            className="min-h-11 rounded-sm border border-line bg-canvas p-2 text-small file:me-3 file:min-h-8 file:rounded-xs file:border-0 file:bg-elevated file:px-3 file:text-small file:font-medium file:text-ink"
          />
          {asset ? (
            <span className="text-caption font-normal text-ink-muted">
              {t('studio.media.currentFile')}: {asset.fileName} · {formatFileSize(asset.size)}
            </span>
          ) : null}
          <span className="text-caption font-normal text-ink-muted">{t('studio.media.fileHint')}</span>
        </label>

        <label className="flex flex-col gap-1.5 text-small font-medium">
          {t('studio.media.title')}
          <input
            name="title"
            required
            maxLength={120}
            defaultValue={asset?.title ?? ''}
            className="min-h-11 rounded-sm border border-line bg-canvas px-3 text-body"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-small font-medium">
          {t('studio.media.description')}
          <textarea
            name="description"
            rows={3}
            maxLength={4000}
            defaultValue={asset?.description ?? ''}
            className="rounded-sm border border-line bg-canvas px-3 py-2 text-body"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-small font-medium">
            {t('studio.media.category')}
            <input
              name="category"
              required
              maxLength={80}
              defaultValue={asset?.category ?? ''}
              className="min-h-11 rounded-sm border border-line bg-canvas px-3 text-body"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-small font-medium">
            {t('studio.media.tags')}
            <input
              name="tags"
              maxLength={838}
              defaultValue={asset?.tags.join(', ') ?? ''}
              placeholder={t('studio.media.tagsHint')}
              className="min-h-11 rounded-sm border border-line bg-canvas px-3 text-body"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5 text-small font-medium">
          {t('studio.media.sourceRights')}
          <textarea
            name="sourceRights"
            required
            rows={2}
            maxLength={500}
            defaultValue={asset?.sourceRights ?? ''}
            placeholder={t('studio.media.sourceRightsHint')}
            className="rounded-sm border border-line bg-canvas px-3 py-2 text-body"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-small font-medium">
          {t('studio.media.sourceUrl')}
          <input
            name="sourceUrl"
            type="url"
            maxLength={2048}
            defaultValue={asset?.sourceUrl ?? ''}
            placeholder="https://"
            dir="ltr"
            className="min-h-11 rounded-sm border border-line bg-canvas px-3 text-body"
          />
          <span className="text-caption font-normal text-ink-muted">{t('studio.media.rightsNotice')}</span>
        </label>

        {failed ? <p role="alert" className="text-small text-error-ink">{t('studio.media.saveError')}</p> : null}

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

export function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`
  if (size < 1024 ** 2) return `${(size / 1024).toFixed(1)} KB`
  if (size < 1024 ** 3) return `${(size / 1024 ** 2).toFixed(1)} MB`
  return `${(size / 1024 ** 3).toFixed(1)} GB`
}
