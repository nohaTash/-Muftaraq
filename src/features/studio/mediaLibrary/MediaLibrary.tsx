/** Audio and video files of a workspace, shared by all its episodes. */
import { useMemo, useState } from 'react'
import { LayoutGrid, List, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { DeleteMediaDialog } from './DeleteMediaDialog'
import { MediaAssetCard } from './MediaAssetCard'
import { MediaAssetFormDialog } from './MediaAssetFormDialog'
import { MediaAssetTable } from './MediaAssetTable'
import { useStudioMediaAssets } from './useStudioMediaAssets'
import { useT } from '@/hooks/useT'
import { usePreferences } from '@/stores/preferencesStore'
import type { StudioMediaAsset, StudioMediaInput, StudioMediaType } from '@/types/studioMedia'
import { useStudioLocation } from '@/layouts/studio/useStudioLocation'

/** compact: shown inside an episode step, whose title already names the library. */
export function MediaLibrary({ compact = false }: { compact?: boolean } = {}) {
  const t = useT()
  const locale = usePreferences((state) => state.locale)
  const { workspaceId } = useStudioLocation()
  const { assets, loading, error, reload, create, update, remove } = useStudioMediaAssets(workspaceId)
  const [query, setQuery] = useState('')
  const [mediaType, setMediaType] = useState<StudioMediaType | 'all'>('all')
  const [category, setCategory] = useState('all')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [formOpen, setFormOpen] = useState(false)
  const [editingAsset, setEditingAsset] = useState<StudioMediaAsset>()
  const [deletingAsset, setDeletingAsset] = useState<StudioMediaAsset | null>(null)
  const [notice, setNotice] = useState('')

  const categories = useMemo(
    () => [...new Set(assets.map((asset) => asset.category))].sort((a, b) => a.localeCompare(b, locale)),
    [assets, locale],
  )
  const visibleAssets = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase(locale)
    return assets.filter((asset) => {
      const matchesQuery =
        !normalized ||
        [asset.title, asset.description, asset.category, asset.fileName, asset.sourceRights, asset.sourceUrl, ...asset.tags]
          .join(' ')
          .toLocaleLowerCase(locale)
          .includes(normalized)
      return matchesQuery && (mediaType === 'all' || asset.mediaType === mediaType) && (category === 'all' || asset.category === category)
    })
  }, [assets, category, locale, mediaType, query])
  const dateLabels = useMemo(
    () => new Map(assets.map((asset) => [
      asset.id,
      new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en', { dateStyle: 'medium' }).format(new Date(asset.updatedAt)),
    ])),
    [assets, locale],
  )

  const openCreate = () => {
    setNotice('')
    setEditingAsset(undefined)
    setFormOpen(true)
  }
  const openEdit = (asset: StudioMediaAsset) => {
    setNotice('')
    setEditingAsset(asset)
    setFormOpen(true)
  }
  const save = async (input: StudioMediaInput) => {
    if (editingAsset) {
      await update(editingAsset.id, input)
      setNotice(t('studio.media.updatedNotice'))
    } else {
      await create(input)
      setNotice(t('studio.media.createdNotice'))
    }
    window.dispatchEvent(new Event('studio-media-change'))
  }
  const deleteAsset = async (id: string) => {
    await remove(id)
    window.dispatchEvent(new Event('studio-media-change'))
    setNotice(t('studio.media.deletedNotice'))
    setDeletingAsset(null)
  }

  return (
    <div>


      <section aria-labelledby="media-library-heading">
        <div className={compact ? "flex justify-end" : "flex flex-col gap-4 border-b border-line pb-5 lg:flex-row lg:items-end lg:justify-between"}>
          <div className={compact ? "sr-only" : undefined}>
            <h2 id="media-library-heading" className="text-h3 font-semibold text-ink">{t('studio.media.libraryTitle')}</h2>
            <p className="mt-1 max-w-prose text-small text-ink-muted">{t('studio.media.storageHint')}</p>
          </div>
          {assets.length > 0 ? (
            <Button onClick={openCreate}>
              <Plus aria-hidden="true" />
              {t('studio.media.addAction')}
            </Button>
          ) : null}
        </div>

        <div className="mt-4 flex flex-col gap-3 xl:flex-row xl:items-end">
          <label className="relative min-w-0 flex-1">
            <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            <span className="sr-only">{t('studio.media.search')}</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('studio.media.search')}
              className="min-h-11 w-full rounded-sm border border-line bg-surface ps-10 pe-3 text-body"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2 xl:w-[26rem]">
            <label className="flex flex-col gap-1 text-caption text-ink-muted">
              {t('studio.media.typeFilter')}
              <select
                value={mediaType}
                onChange={(event) => setMediaType(event.target.value as StudioMediaType | 'all')}
                className="min-h-11 rounded-sm border border-line bg-surface px-3 text-body text-ink"
              >
                <option value="all">{t('studio.media.allTypes')}</option>
                <option value="audio">{t('studio.media.type.audio')}</option>
                <option value="video">{t('studio.media.type.video')}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-caption text-ink-muted">
              {t('studio.media.categoryFilter')}
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="min-h-11 rounded-sm border border-line bg-surface px-3 text-body text-ink"
              >
                <option value="all">{t('studio.media.allCategories')}</option>
                {categories.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
          </div>
          <div className="flex items-center justify-between gap-3 xl:justify-end">
            <p className="text-small text-ink-muted" aria-live="polite">
              {t('studio.media.resultCount').replace('{count}', String(visibleAssets.length))}
            </p>
            <div className="flex rounded-sm border border-line bg-surface p-0.5" role="group" aria-label={t('studio.media.viewMode')}>
              <Button
                type="button"
                variant={view === 'grid' ? 'secondary' : 'ghost'}
                size="sm"
                aria-pressed={view === 'grid'}
                aria-label={t('studio.media.gridView')}
                onClick={() => setView('grid')}
              >
                <LayoutGrid aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant={view === 'list' ? 'secondary' : 'ghost'}
                size="sm"
                aria-pressed={view === 'list'}
                aria-label={t('studio.media.listView')}
                onClick={() => setView('list')}
              >
                <List aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>

        {notice ? <p role="status" className="mt-4 rounded-sm border border-success/30 bg-success/10 px-3 py-2 text-small text-success-ink">{notice}</p> : null}

        {error ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-error/30 bg-error/10 p-3">
            <p role="alert" className="text-small text-error-ink">{t('studio.media.loadError')}</p>
            <Button size="sm" variant="secondary" onClick={() => void reload()}>{t('state.retry')}</Button>
          </div>
        ) : null}

        {loading ? (
          <p role="status" className="py-10 text-center text-small text-ink-muted">{t('state.loading')}</p>
        ) : assets.length === 0 ? (
          <div className="mt-6 rounded-md border border-dashed border-line-strong p-8 text-center">
            <h3 className="text-body font-semibold text-ink">{t('studio.media.emptyTitle')}</h3>
            <p className="mx-auto mt-1 max-w-prose text-small text-ink-muted">{t('studio.media.emptyBody')}</p>
            <Button className="mt-4" onClick={openCreate}>
              <Plus aria-hidden="true" />
              {t('studio.media.addAction')}
            </Button>
          </div>
        ) : visibleAssets.length === 0 ? (
          <p className="mt-6 rounded-md bg-elevated p-6 text-center text-small text-ink-muted">{t('studio.media.noMatches')}</p>
        ) : view === 'grid' ? (
          <div className="mt-5 grid items-start gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {visibleAssets.map((asset) => (
              <MediaAssetCard
                key={asset.id}
                asset={asset}
                dateLabel={dateLabels.get(asset.id) ?? ''}
                onEdit={() => openEdit(asset)}
                onDelete={() => setDeletingAsset(asset)}
              />
            ))}
          </div>
        ) : (
          <div className="mt-5">
            <MediaAssetTable assets={visibleAssets} dateLabels={dateLabels} onEdit={openEdit} onDelete={setDeletingAsset} />
          </div>
        )}

        <p className="mt-5 text-caption text-ink-muted">{t('studio.media.localOnlyNotice')}</p>
      </section>

      <MediaAssetFormDialog
        open={formOpen}
        asset={editingAsset}
        onClose={() => {
          setFormOpen(false)
          setEditingAsset(undefined)
        }}
        onSave={save}
      />
      <DeleteMediaDialog asset={deletingAsset} onClose={() => setDeletingAsset(null)} onConfirm={deleteAsset} />
    </div>
  )
}

