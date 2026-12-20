import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import type { StudioMediaAsset } from '@/types/studioMedia'

type DeleteMediaDialogProps = {
  asset: StudioMediaAsset | null
  onClose: () => void
  onConfirm: (id: string) => Promise<void>
}

export function DeleteMediaDialog({ asset, onClose, onConfirm }: DeleteMediaDialogProps) {
  const t = useT()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [deleting, setDeleting] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (asset && !dialog.open) {
      setFailed(false)
      dialog.showModal()
    }
    if (!asset && dialog.open) dialog.close()
  }, [asset])

  if (!asset) return null

  const remove = async () => {
    setDeleting(true)
    setFailed(false)
    try {
      await onConfirm(asset.id)
      onClose()
    } catch {
      setFailed(true)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="delete-media-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!deleting) onClose()
      }}
      className="m-auto w-[min(92vw,30rem)] rounded-lg border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-scrim sm:p-6"
    >
      <h2 id="delete-media-title" className="text-h4 font-semibold">{t('studio.media.deleteTitle')}</h2>
      <p className="mt-2 text-body text-ink-muted">
        {t('studio.media.deleteConfirm')} <strong className="text-ink">{asset.title}</strong>
      </p>
      <p className="mt-2 text-small text-warning-ink">{t('studio.media.deleteWarning')}</p>
      {failed ? <p role="alert" className="mt-3 text-small text-error-ink">{t('studio.media.deleteError')}</p> : null}
      <div className="mt-6 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose} disabled={deleting}>{t('common.cancel')}</Button>
        <Button type="button" onClick={() => void remove()} disabled={deleting} className="bg-error text-white hover:brightness-110">
          {deleting ? t('state.loading') : t('studio.media.deleteAction')}
        </Button>
      </div>
    </dialog>
  )
}
