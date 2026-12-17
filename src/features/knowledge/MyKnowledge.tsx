import { useId, useState } from 'react'
import { Link2, NotebookPen, Quote, Search, Trash2 } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { Button, ButtonLink } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { formatClock } from '@/features/player/listeningMath'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'
import { paths } from '@/routes/paths'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { knowledgeRepository } from '@/services/repositories/knowledgeRepository'
import { usePreferences } from '@/stores/preferencesStore'
import type { KnowledgeConcept, KnowledgeIndex, SavedItem } from '@/types/knowledge'
import { normalizeArabic } from './arabic'
import { ConceptChips, NextIdeaCard, RelationBadge, useListenAt } from './components'
import { heardCoverage, lookup, memoryLinks, suggestNext, type MemoryLink } from './engine'
import { useKnowledgeIndex, useKnowledgeRevision, usePersonalKnowledge } from './useKnowledge'

type Filter = 'all' | 'quote' | 'idea'

/** My Knowledge (APP-07): the user's saved quotes and ideas, linked to each other through the content. */
export function MyKnowledge() {
  const t = useT()
  const personal = usePersonalKnowledge()
  const indexState = useKnowledgeIndex()
  const index = indexState.status === 'ready' ? indexState.index : undefined
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [removed, setRemoved] = useState<SavedItem | null>(null)
  const searchId = useId()

  if (personal.status === 'loading') return <p role="status" className="py-8 text-small text-ink-muted">{t('state.loading')}</p>
  if (personal.status === 'error') return <StateView tone="error" icon={<Trash2 />} title={t('k.personalError')} />

  const { saved } = personal
  if (!saved.length && !removed) {
    return (
      <StateView icon={<NotebookPen />} title={t('k.mine.empty.title')} body={t('k.mine.empty.body')}
        action={<ButtonLink to={paths.app.home}>{t('k.mine.empty.action')}</ButtonLink>} />
    )
  }

  const q = normalizeArabic(query)
  const visible = saved.filter((item) => {
    if (filter !== 'all' && item.kind !== filter) return false
    if (!q) return true
    const title = catalogRepository.getContent(item.contentId)?.title
    return [item.quote ?? '', item.note, title?.ar ?? '', title?.en ?? ''].some((text) => normalizeArabic(text).includes(q))
  })

  const remove = async (item: SavedItem) => {
    await knowledgeRepository.remove(item.id)
    setRemoved(item)
    useKnowledgeRevision.getState().bump()
  }
  const undo = async () => {
    if (!removed) return
    await knowledgeRepository.restore(removed)
    setRemoved(null)
    useKnowledgeRevision.getState().bump()
  }

  const latest = saved[0]
  const resurfaced = index && latest ? memoryLinks(index, latest, saved).filter((l) => l.item.createdAt < latest.createdAt).slice(0, 3) : []
  const suggestion = index ? suggestNext(index, heardCoverage(index, personal.intervals), saved, personal.dismissed, 1)[0] : undefined

  return (
    <div className="flex min-w-0 flex-col gap-8">
      {removed ? (
        <p role="status" className="flex flex-wrap items-center gap-3 rounded-md bg-elevated px-4 py-2 text-small text-ink">
          {t('k.mine.deleted')}
          <Button size="sm" variant="secondary" onClick={() => void undo()}>{t('k.mine.undo')}</Button>
        </p>
      ) : null}

      {resurfaced.length && latest ? (
        <section aria-labelledby="memory-title" className="rounded-lg bg-elevated p-4 sm:p-5">
          <h2 id="memory-title" className="text-h3 text-ink">{t('k.mine.memory.title')}</h2>
          <p className="mt-1 text-small text-ink-muted">{t('k.mine.memory.body')}</p>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {resurfaced.map((link) => <li key={link.item.id}><MemoryLinkRow link={link} /></li>)}
          </ul>
        </section>
      ) : null}

      {suggestion ? (
        <NextIdeaCard suggestion={suggestion}
          onDismiss={(id) => void knowledgeRepository.dismissSuggestion(id).then(() => useKnowledgeRevision.getState().bump())} />
      ) : null}

      <section aria-labelledby="saved-title" className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="saved-title" className="text-h3 text-ink">
            <bdi className="tabular-nums">{saved.length}</bdi> {t('k.mine.count')}
          </h2>
          <SegmentedControl<Filter> legend={t('k.mine.filter')} value={filter} onChange={setFilter}
            options={[{ value: 'all', label: t('k.mine.filter.all') }, { value: 'quote', label: t('k.mine.filter.quote') }, { value: 'idea', label: t('k.mine.filter.idea') }]} />
        </div>
        <div className="relative mt-4">
          <label htmlFor={searchId} className="sr-only">{t('k.mine.search')}</label>
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input id={searchId} type="search" dir="auto" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('k.mine.search')}
            className="min-h-11 w-full rounded-md border border-line-strong bg-surface ps-9 pe-3 text-body text-ink" />
        </div>
        {visible.length ? (
          <ul className="mt-4 space-y-4">
            {visible.map((item) => (
              <li key={item.id}><SavedItemCard item={item} all={saved} index={index} onRemove={() => void remove(item)} /></li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-small text-ink-muted">{t('k.mine.noResults')}</p>
        )}
      </section>
    </div>
  )
}

function SavedItemCard({ item, all, index, onRemove }: { item: SavedItem; all: readonly SavedItem[]; index?: KnowledgeIndex; onRemove: () => void }) {
  const t = useT()
  const pick = useLocalized()
  const listenAt = useListenAt()
  const locale = usePreferences((s) => s.locale)
  const content = catalogRepository.getContent(item.contentId)
  const passage = index ? lookup(index).passage.get(item.passageId) : undefined
  const concepts = passage ? passage.conceptIds.map((id) => lookup(index!).concept.get(id)).filter((c): c is KnowledgeConcept => Boolean(c)) : []
  const links = index ? memoryLinks(index, item, all) : []
  const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : 'en', { dateStyle: 'medium' }).format(new Date(item.createdAt))

  return (
    <article className="min-w-0 rounded-lg border border-line bg-surface p-4" data-kind={item.kind}>
      <div className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
        <span className="inline-flex items-center gap-1 rounded-full bg-elevated px-2.5 py-0.5 font-medium text-ink">
          {item.kind === 'quote' ? <Quote className="size-3.5" aria-hidden="true" /> : <NotebookPen className="size-3.5" aria-hidden="true" />}
          {t(item.kind === 'quote' ? 'k.mine.quote' : 'k.mine.idea')}
        </span>
        <time dateTime={item.createdAt}>{date}</time>
      </div>
      {item.quote ? (
        <>
          <blockquote dir="rtl" lang="ar" className="mt-2 text-body-lg text-ink [overflow-wrap:anywhere]">«{item.quote}»</blockquote>
          <p className="mt-1 text-caption text-ink-muted">{t('k.auto')}</p>
        </>
      ) : (
        <p dir="auto" className="mt-2 text-body-lg text-ink [overflow-wrap:anywhere]">{item.note}</p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-ink-muted">
        <span className="font-medium text-ink">{content ? pick(content.title) : item.contentId}</span>
        <bdi dir="ltr" className="tabular-nums">{item.endMs > item.startMs ? `${formatClock(item.startMs)}–${formatClock(item.endMs)}` : formatClock(item.startMs)}</bdi>
        {content?.audio ? (
          <button type="button" onClick={() => void listenAt(item.contentId, item.startMs)} className="inline-flex min-h-9 items-center text-accent-ink underline">
            {t('k.playFrom')} <bdi className="ms-1">{formatClock(item.startMs)}</bdi>
          </button>
        ) : null}
      </div>
      {concepts.length ? <div className="mt-3"><ConceptChips concepts={concepts.slice(0, 5)} label={t('k.explore.concepts')} /></div> : null}
      {item.kind === 'quote' ? <NoteEditor item={item} /> : null}
      {links.length ? (
        <details className="mt-3 border-t border-line pt-3">
          <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-small font-medium text-accent-ink">
            <Link2 className="size-4" aria-hidden="true" />{t('k.mine.linked')} (<bdi>{links.length}</bdi>)
          </summary>
          <ul className="mt-2 space-y-2">{links.map((link) => <li key={link.item.id}><MemoryLinkRow link={link} /></li>)}</ul>
        </details>
      ) : null}
      <div className="mt-3 flex justify-end">
        <Button variant="ghost" size="sm" onClick={onRemove}><Trash2 aria-hidden="true" />{t('k.mine.delete')}</Button>
      </div>
    </article>
  )
}

function MemoryLinkRow({ link }: { link: MemoryLink }) {
  const t = useT()
  const pick = useLocalized()
  const content = catalogRepository.getContent(link.item.contentId)
  return (
    <div className="min-w-0 rounded-md border border-line bg-canvas p-3">
      <div className="flex flex-wrap items-center gap-2">
        {link.relation ? <RelationBadge type={link.relation.type} /> : (
          <span className="rounded-full bg-elevated px-2.5 py-0.5 text-caption font-medium text-ink">{t(`k.mine.link.${link.reason}` as TranslationKey)}</span>
        )}
        <span className="text-caption text-ink-muted">{content ? pick(content.title) : ''} · <bdi className="tabular-nums">{formatClock(link.item.startMs)}</bdi></span>
      </div>
      <p dir="auto" className="mt-1.5 line-clamp-3 text-small text-ink">{link.item.quote ? `«${link.item.quote}»` : link.item.note}</p>
      {link.relation ? <p className="mt-1 text-caption text-ink-muted">{pick(link.relation.explanation)}</p>
        : link.concepts.length ? <p className="mt-1 text-caption text-ink-muted" dir="rtl">{link.concepts.map((c) => c.label).join('، ')}</p> : null}
    </div>
  )
}

function NoteEditor({ item }: { item: SavedItem }) {
  const t = useT()
  const id = useId()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(item.note)
  const save = async () => {
    await knowledgeRepository.updateNote(item.id, draft.trim())
    setEditing(false)
    useKnowledgeRevision.getState().bump()
  }
  if (!editing) {
    return (
      <div className="mt-3">
        {item.note ? <p dir="auto" className="rounded-md bg-elevated px-3 py-2 text-small text-ink"><span className="font-medium">{t('k.mine.note')}: </span>{item.note}</p> : null}
        <Button className="mt-2" variant="ghost" size="sm" onClick={() => { setDraft(item.note); setEditing(true) }}>
          <NotebookPen aria-hidden="true" />{t(item.note ? 'k.mine.editNote' : 'k.mine.addNote')}
        </Button>
      </div>
    )
  }
  return (
    <form className="mt-3" onSubmit={(e) => { e.preventDefault(); void save() }}>
      <label htmlFor={id} className="text-small font-medium text-ink">{t('k.mine.note')}</label>
      <textarea id={id} dir="auto" rows={2} maxLength={500} value={draft} onChange={(e) => setDraft(e.target.value)}
        className="mt-1 w-full resize-y rounded-sm border border-line-strong bg-canvas p-2.5 text-body text-ink" />
      <div className="mt-2 flex gap-2">
        <Button size="sm" type="submit">{t('k.mine.saveNote')}</Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>{t('k.save.cancel')}</Button>
      </div>
    </form>
  )
}
