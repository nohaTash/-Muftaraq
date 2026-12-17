import { Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'
import type { StudioMediaAsset } from '@/types/studioMedia'
import { formatFileSize } from './MediaAssetFormDialog'

type MediaAssetTableProps = {
  assets: StudioMediaAsset[]
  dateLabels: Map<string, string>
  onEdit: (asset: StudioMediaAsset) => void
  onDelete: (asset: StudioMediaAsset) => void
}

export function MediaAssetTable({ assets, dateLabels, onEdit, onDelete }: MediaAssetTableProps) {
  const t = useT()
  return (
    <div className="overflow-x-auto rounded-md border border-line bg-surface">
      <table className="w-full min-w-[66rem] border-collapse text-start text-small">
        <thead className="bg-elevated text-caption text-ink-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">{t('studio.media.title')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('studio.media.typeLabel')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('studio.media.category')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('studio.media.tags')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('studio.media.sourceRights')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('studio.media.fileSize')}</th>
            <th scope="col" className="px-4 py-3 font-medium">{t('studio.media.updated')}</th>
            <th scope="col" className="px-4 py-3 font-medium"><span className="sr-only">{t('studio.media.actions')}</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {assets.map((asset) => (
            <tr key={asset.id} className="align-top hover:bg-elevated/50">
              <td className="max-w-64 px-4 py-3">
                <p className="font-medium text-ink">{asset.title}</p>
                <p className="mt-1 break-all text-caption text-ink-muted">{asset.fileName}</p>
                {asset.description ? <p className="mt-1 line-clamp-2 text-caption text-ink-muted">{asset.description}</p> : null}
              </td>
              <td className="px-4 py-3 text-ink">{t(`studio.media.type.${asset.mediaType}` as TranslationKey)}</td>
              <td className="px-4 py-3 text-ink">{asset.category}</td>
              <td className="max-w-48 px-4 py-3 text-ink-muted">{asset.tags.join(', ') || '—'}</td>
              <td className="max-w-56 px-4 py-3">
                <p className="line-clamp-2 text-ink-muted">{asset.sourceRights}</p>
                {asset.sourceUrl ? <a href={asset.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 block max-w-48 truncate text-caption text-accent underline">{asset.sourceUrl}</a> : null}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{formatFileSize(asset.size)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{dateLabels.get(asset.id)}</td>
              <td className="px-4 py-3">
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => onEdit(asset)} aria-label={`${t('studio.media.editAction')}: ${asset.title}`}>
                    <Pencil aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => onDelete(asset)} aria-label={`${t('studio.media.deleteAction')}: ${asset.title}`} className="text-error-ink">
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
