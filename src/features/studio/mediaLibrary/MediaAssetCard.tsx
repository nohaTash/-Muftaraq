import { Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'
import type { StudioMediaAsset } from '@/types/studioMedia'
import { formatFileSize } from './MediaAssetFormDialog'

type MediaAssetCardProps = {
  asset: StudioMediaAsset
  dateLabel: string
  onEdit: () => void
  onDelete: () => void
}

export function MediaAssetCard({ asset, dateLabel, onEdit, onDelete }: MediaAssetCardProps) {
  const t = useT()
  return (
    <article className="flex min-w-0 flex-col rounded-md border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="inline-flex rounded-full bg-accent/10 px-2.5 py-1 text-caption font-medium text-accent-ink">
            {t(`studio.media.type.${asset.mediaType}` as TranslationKey)}
          </span>
          <h3 className="mt-2 break-words text-body font-semibold text-ink">{asset.title}</h3>
          <p className="mt-1 break-all text-caption text-ink-muted">{asset.fileName}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={onEdit}
            aria-label={`${t('studio.media.editAction')}: ${asset.title}`}
          >
            <Pencil aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onDelete}
            aria-label={`${t('studio.media.deleteAction')}: ${asset.title}`}
            className="text-error-ink"
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      </div>

      <p className="mt-3 line-clamp-3 min-h-[3.75rem] text-small text-ink-muted">
        {asset.description || t('studio.media.noDescription')}
      </p>

      <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 text-small">
        <div>
          <dt className="text-caption text-ink-muted">{t('studio.media.category')}</dt>
          <dd className="mt-0.5 truncate font-medium text-ink">{asset.category}</dd>
        </div>
        <div>
          <dt className="text-caption text-ink-muted">{t('studio.media.fileSize')}</dt>
          <dd className="mt-0.5 font-medium text-ink">{formatFileSize(asset.size)}</dd>
        </div>
      </dl>

      {asset.tags.length ? (
        <ul aria-label={t('studio.media.tags')} className="mt-3 flex flex-wrap gap-1.5">
          {asset.tags.map((tag) => (
            <li key={tag} className="max-w-full truncate rounded-full bg-elevated px-2 py-1 text-caption text-ink-muted">
              {tag}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-3 border-t border-line pt-3">
        <p className="line-clamp-2 text-caption text-ink-muted">
          <span className="font-medium text-ink">{t('studio.media.sourceRights')}:</span> {asset.sourceRights}
        </p>
        {asset.sourceUrl ? (
          <a
            href={asset.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-block max-w-full truncate text-caption text-accent underline underline-offset-2"
          >
            {asset.sourceUrl}
          </a>
        ) : null}
        <p className="mt-2 text-caption text-ink-muted">{dateLabel}</p>
      </div>
    </article>
  )
}
