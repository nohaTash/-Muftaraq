import { useEffect, useId, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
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
import type { KnowledgeConcept, KnowledgeIndex, LibraryLabel, SavedItem } from '@/types/knowledge'
import { normalizeArabic } from './arabic'
import { ConceptChips, NextIdeaCard, RelationBadge, SourcePlayback } from './components'
import { heardCoverage, lookup, memoryLinks, suggestNext, type MemoryLink } from './engine'
import { libraryItemLink, mapPassageLink, passageSource, resolveKnowledgeSource, savedPassage, savedSource } from './source'
import { useKnowledgeIndex, usePersonalKnowledge } from './useKnowledge'
import { LibraryAssignments, LibraryOrganization, useLibraryLabels } from './LibraryOrganization'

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
  const [feedback, setFeedback] = useState<'error' | 'restored'>()
  const [busy, setBusy] = useState(false)
  const organization = useLibraryLabels()
  const [collection, setCollection] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const searchId = useId()
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('tab') === 'library' ? params.get('saved') : null
  const clearSelection = () => {
    if (!selectedId) return
    const next = new URLSearchParams(params)
    next.delete('saved')
    setParams(next, { replace: true, preventScrollReset: true })
  }
  useEffect(() => {
    if (!selectedId) return
    setQuery('')
    setFilter('all')
    setCollection('')
    setTags([])
  }, [selectedId])
  useEffect(() => {
    if (!selectedId || personal.status !== 'ready') return
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(`saved-${selectedId}`)
      target?.scrollIntoView({ block: 'nearest' })
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [selectedId, personal.status])

  if (personal.status === 'loading') return <p role="status" className="py-8 text-small text-ink-muted">{t('state.loading')}</p>
  if (personal.failed.has('saved')) return <div className="space-y-4">
    <LibraryOrganization data={organization} />
    <StateView tone="error" icon={<Trash2 />} title={t('k.personalError')}
      action={<Button variant="secondary" onClick={personal.retry}>{t('state.retry')}</Button>} />
  </div>

  const { saved } = personal
  const empty = !saved.length && !removed && !selectedId
  const collections = organization.labels.filter((label) => label.kind === 'collection')
  const personalTags = organization.labels.filter((label) => label.kind === 'tag')
  const selectedCollection = collections.some((label) => label.id === collection) ? collection : ''
  const selectedTags = tags.filter((id) => personalTags.some((label) => label.id === id))
  const filtered = Boolean(query || filter !== 'all' || selectedCollection || selectedTags.length)

  const q = normalizeArabic(query)
  const visible = saved.filter((item) => {
    if (item.id === selectedId) return true
    if (filter !== 'all' && item.kind !== filter) return false
    if (selectedCollection && !item.collectionIds?.includes(selectedCollection)) return false
    if (!selectedTags.every((id) => item.tagIds?.includes(id))) return false
    if (!q) return true
    const title = catalogRepository.getContent(item.contentId)?.title
    return [item.quote ?? '', item.note, title?.ar ?? '', title?.en ?? ''].some((text) => normalizeArabic(text).includes(q))
  })

  const act = async (operation: () => Promise<void>) => {
    setBusy(true)
    setFeedback(undefined)
    try { await operation() } catch { setFeedback('error') } finally { setBusy(false) }
  }

  const latest = saved[0]
  const resurfaced = index && latest ? memoryLinks(index, latest, saved).filter((l) => l.item.createdAt < latest.createdAt).slice(0, 3) : []
  const suggestion = index && !personal.failed.has('dismissed') ?
    suggestNext(index, heardCoverage(index, personal.intervals), saved, personal.dismissed, 1)[0] : undefined

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <LibraryOrganization data={organization} />
      {selectedId && !saved.some((item) => item.id === selectedId) ? <p role="status">{t('k.map.savedUnavailable')}</p> : null}
      {feedback ? <p role="status" className={feedback === 'error' ? 'text-error-ink' : 'text-ink'}>
        {t(feedback === 'error' ? 'k.mine.writeError' : 'k.mine.restored')}</p> : null}
      {personal.failed.size ? <div className="flex flex-wrap items-center gap-2 text-small text-error-ink">
        <span role="status">{t('k.mine.partialError')}</span><Button variant="secondary" onClick={personal.retry}>{t('state.retry')}</Button>
      </div> : null}
      {removed ? (
        <div className="flex flex-wrap items-center gap-3 rounded-md bg-elevated px-4 py-2 text-small text-ink">
          <span role="status">{t('k.mine.deleted')}</span>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void act(async () => {
            await knowledgeRepository.restore(removed)
            setRemoved(null)
            setFeedback('restored')
          })}>{t('k.mine.undo')}</Button>
        </div>
      ) : null}

      {empty && suggestion ? <NextIdeaCard key={suggestion.id} suggestion={suggestion} /> : null}

      {empty && !organization.labels.length ? <StateView icon={<NotebookPen />} title={t('k.mine.empty.title')} body={t('k.mine.empty.body')}
        action={<ButtonLink to={paths.app.home}>{t('k.mine.empty.action')}</ButtonLink>} /> : <section aria-labelledby="saved-title" className="min-w-0">
        <div className="grid gap-3 rounded-lg border border-line bg-surface p-3 sm:p-4">
          <h2 id="saved-title" className="text-h3 text-ink"><bdi className="tabular-nums">{saved.length}</bdi> {t('k.mine.count')}</h2>
          <div className="relative">
            <label htmlFor={searchId} className="sr-only">{t('k.mine.search')}</label>
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <input id={searchId} type="search" dir="auto" value={query} onChange={(e) => { clearSelection(); setQuery(e.target.value) }} placeholder={t('k.mine.search')}
              className="min-h-11 w-full rounded-md border border-line-strong bg-canvas ps-9 pe-3 text-body text-ink" />
          </div>
          <SegmentedControl<Filter> legend={t('k.mine.filter')} value={filter} onChange={(value) => { clearSelection(); setFilter(value) }}
            options={[{ value: 'all', label: t('k.mine.filter.all') }, { value: 'quote', label: t('k.mine.filter.quote') }, { value: 'idea', label: t('k.mine.filter.idea') }]} />
          {collections.length ? <label className="grid max-w-sm gap-1 text-small">
            {t('k.organize.collection.one')}
            <select value={selectedCollection} onChange={(event) => { clearSelection(); setCollection(event.target.value) }} dir="auto"
              className="min-h-11 min-w-0 rounded-md border border-line-strong bg-canvas px-3 text-ink">
              <option value="">{t('k.organize.allCollections')}</option>
              {collections.map((label) => <option key={label.id} value={label.id}>{label.name}</option>)}
            </select>
          </label> : null}
          {personalTags.length ? <fieldset className="min-w-0">
            <legend className="text-small">{t('k.organize.tag.plural')}</legend>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {personalTags.map((label) => <button key={label.id} type="button" aria-pressed={selectedTags.includes(label.id)}
                onClick={() => { clearSelection(); setTags((ids) => ids.includes(label.id) ? ids.filter((id) => id !== label.id) : [...ids, label.id]) }}
                className="min-h-11 min-w-0 rounded-full border border-line px-3 text-small [overflow-wrap:anywhere] aria-pressed:border-focus aria-pressed:bg-accent-soft aria-pressed:text-accent-ink">
                <bdi>{label.name}</bdi>
              </button>)}
            </div>
          </fieldset> : null}
          {filtered ? <Button type="button" variant="ghost" className="justify-self-start" onClick={() => {
            clearSelection()
            setFilter('all')
            setQuery('')
            setCollection('')
            setTags([])
          }}>{t('k.organize.reset')}</Button> : null}
        </div>
        {visible.length ? (
          <ul className="mt-4 space-y-4">
            {visible.map((item) => (
              <li key={item.id}><SavedItemCard item={item} all={saved} index={index} selected={item.id === selectedId} busy={busy}
                labels={organization.labels} onRemove={() => void act(async () => {
                  const deleted = await knowledgeRepository.remove(item.id)
                  if (!deleted) throw new Error('Saved item unavailable')
                  setRemoved(deleted)
                })} /></li>
            ))}
          </ul>
        ) : (
          <p role="status" className="mt-4 text-small text-ink-muted">{t(selectedCollection && !saved.some((item) =>
            item.collectionIds?.includes(selectedCollection)) ? 'k.organize.emptyCollection' : 'k.mine.noResults')}</p>
        )}
      </section>}
      {resurfaced.length && latest ? (
        <section aria-labelledby="memory-title" className="rounded-lg bg-elevated p-4 sm:p-5">
          <h2 id="memory-title" className="text-h3 text-ink">{t('k.mine.memory.title')}</h2>
          <p className="mt-1 text-small text-ink-muted">{t('k.mine.memory.body')}</p>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {resurfaced.map((link) => <li key={link.item.id}><MemoryLinkRow link={link} index={index} /></li>)}
          </ul>
        </section>
      ) : null}
      {!empty && suggestion ? <NextIdeaCard key={suggestion.id} suggestion={suggestion} /> : null}
    </div>
  )
}

function SavedItemCard({ item, all, index, onRemove, selected, busy, labels }: { item: SavedItem; all: readonly SavedItem[];
  index?: KnowledgeIndex; selected: boolean; busy: boolean; onRemove: () => void; labels: readonly LibraryLabel[] }) {
  const t = useT()
  const pick = useLocalized()
  const locale = usePreferences((s) => s.locale)
  const record = catalogRepository.getContent(item.contentId)
  const content = record?.versionId === item.versionId ? record : undefined
  const passage = savedPassage(index, item)
  const source = savedSource(item)
  const concepts = passage ? passage.conceptIds.map((id) => lookup(index!).concept.get(id)).filter((c): c is KnowledgeConcept => Boolean(c)) : []
  const links = index ? memoryLinks(index, item, all) : []
  const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : 'en', { dateStyle: 'medium' }).format(new Date(item.createdAt))

  return (
    <article id={`saved-${item.id}`} tabIndex={-1} aria-current={selected || undefined}
      className="min-w-0 scroll-mt-24 rounded-lg border border-line bg-surface p-4 aria-current:ring-2 aria-current:ring-focus" data-kind={item.kind}>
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
      <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2 text-small text-ink-muted [overflow-wrap:anywhere]">
        <span className="font-medium text-ink">{content ? pick(content.title) : item.contentId}</span>
        <bdi dir="ltr" className="tabular-nums">{item.kind === 'quote' && item.endMs > item.startMs ?
          `${formatClock(item.startMs)}–${formatClock(item.endMs)}` : formatClock(source.atMs)}</bdi>
        <SourcePlayback source={source} className="inline-flex min-h-11 items-center text-accent-ink underline">
          {t('k.playFrom')} <bdi className="ms-1">{formatClock(source.atMs)}</bdi>
        </SourcePlayback>
        {passage && resolveKnowledgeSource(passageSource(passage)) ? <Link className="inline-flex min-h-11 items-center text-accent-ink underline" to={mapPassageLink(passage)}>{t('k.map.viewSaved')}</Link> : null}
        {item.kind === 'idea' && item.captureMs === undefined ? <span className="text-caption">{t('k.source.legacy')}</span> : null}
      </div>
      {concepts.length ? <div className="mt-3"><ConceptChips concepts={concepts.slice(0, 5)} label={t('k.explore.concepts')} /></div> : null}
      <NoteEditor item={item} />
      <LibraryAssignments item={item} labels={labels} />
      {links.length ? (
        <details className="mt-3 border-t border-line pt-3">
          <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-small font-medium text-accent-ink">
            <Link2 className="size-4" aria-hidden="true" />{t('k.mine.linked')} (<bdi>{links.length}</bdi>)
          </summary>
          <ul className="mt-2 space-y-2">{links.map((link) => <li key={link.item.id}><MemoryLinkRow link={link} index={index} /></li>)}</ul>
        </details>
      ) : null}
      <div className="mt-3 flex justify-end border-t border-line pt-2">
        <Button variant="ghost" size="sm" onClick={onRemove} disabled={busy}><Trash2 aria-hidden="true" />{t('k.mine.delete')}</Button>
      </div>
    </article>
  )
}

function MemoryLinkRow({ link, index }: { link: MemoryLink; index?: KnowledgeIndex }) {
  const t = useT()
  const pick = useLocalized()
  const record = catalogRepository.getContent(link.item.contentId)
  const content = record?.versionId === link.item.versionId ? record : undefined
  const passage = savedPassage(index, link.item)
  const source = savedSource(link.item)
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
        : <ConceptChips concepts={link.concepts} label={t('k.sharedConcepts')} />}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 text-small">
        <Link to={libraryItemLink(link.item.id)} className="inline-flex min-h-11 items-center text-accent-ink underline">{t('k.map.openSaved')}</Link>
        <SourcePlayback source={source} className="min-h-11 text-accent-ink underline">
          {t('k.playFrom')} <bdi>{formatClock(source.atMs)}</bdi>
        </SourcePlayback>
        {passage && resolveKnowledgeSource(passageSource(passage)) ? (
          <Link to={mapPassageLink(passage)} className="inline-flex min-h-11 items-center text-accent-ink underline">{t('k.map.viewSaved')}</Link>
        ) : null}
      </div>
    </div>
  )
}

function NoteEditor({ item }: { item: SavedItem }) {
  const t = useT()
  const id = useId()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(item.note)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<TranslationKey>()
  const editor = useRef<HTMLTextAreaElement>(null)
  const form = useRef<HTMLDivElement>(null)
  useEffect(() => { if (editing) editor.current?.focus() }, [editing])
  const close = () => {
    setEditing(false)
    requestAnimationFrame(() => form.current?.querySelector('button')?.focus())
  }
  const save = async (note: string) => {
    setBusy(true)
    setMessage(undefined)
    try {
      const result = await knowledgeRepository.updateNote(item.id, note)
      if (result === 'saved') { setMessage('k.saved.noteEdited'); close() }
      else setMessage(result === 'duplicate' ? 'k.saved.duplicate' : 'k.mine.writeError')
    } catch { setMessage('k.mine.writeError') } finally { setBusy(false) }
  }
  const status = message ? <p role="status" className="mt-1 text-small text-ink-muted">{t(message)}</p> : null
  if (!editing) {
    return (
      <div className="mt-3" ref={form}>
        {item.kind === 'quote' && item.note ? <p dir="auto" className="rounded-md bg-elevated px-3 py-2 text-small text-ink"><span className="font-medium">{t('k.mine.note')}: </span>{item.note}</p> : null}
        <Button className="mt-2" variant="ghost" size="sm" onClick={() => { setDraft(item.note); setMessage(undefined); setEditing(true) }}>
          <NotebookPen aria-hidden="true" />{t(item.note || item.kind === 'idea' ? 'k.mine.editNote' : 'k.mine.addNote')}
        </Button>
        {status}
      </div>
    )
  }
  return (
    <form className="mt-3" onSubmit={(e) => { e.preventDefault(); if (draft.trim() && !busy) void save(draft) }}>
      <label htmlFor={id} className="text-small font-medium text-ink">{t('k.mine.note')}</label>
      <textarea ref={editor} id={id} dir="auto" rows={2} maxLength={Math.max(item.note.length, item.kind === 'idea' ? 1000 : 500)} value={draft} onChange={(e) => setDraft(e.target.value)} disabled={busy}
        className="mt-1 w-full resize-y rounded-sm border border-line-strong bg-canvas p-2.5 text-body text-ink" />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" type="submit" disabled={busy || !draft.trim()}>{t('k.mine.saveNote')}</Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setMessage(undefined); close() }}>{t('k.save.cancel')}</Button>
        {item.kind === 'quote' && item.note ? <Button size="sm" variant="ghost" disabled={busy} onClick={() => void save('')}>
          {t('k.mine.clearNote')}</Button> : null}
      </div>
      {status}
    </form>
  )
}
