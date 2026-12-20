import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { deferredRepository } from '@/services/repositories/branchingRepository'
import { knowledgeRepository } from '@/services/repositories/knowledgeRepository'
import { formatClock } from '@/features/player/listeningMath'
import { usePlayer } from '@/features/player/playerStore'
import type { DeferredFork } from '@/types/branching'
import type { KnowledgeIndex, RelationType } from '@/types/knowledge'
import { cn } from '@/utils/cn'
import { KnowledgeMap } from './KnowledgeMap'
import { QuoteBlock, RelationCard, WithKnowledgeIndex } from './components'
import { lookup } from './engine'
import { projectPersonalMap, type MapEvidence, type MapMode } from './personalMap'
import { libraryItemLink, matchesSavedPassage, passageSource, resolveKnowledgeSource } from './source'
import { useKnowledgeIndex, usePersonalKnowledge, type PersonalState } from './useKnowledge'
import { DiscoveryHistory } from './DiscoveryHistory'
import { normalizeArabic } from './arabic'

export function EvidenceLabels({ states }: { states: Iterable<MapEvidence> }) {
  const t = useT()
  return <span className="inline-flex flex-wrap gap-1 text-caption">
    {[...states].map((state) => <span key={state} className="rounded border border-line bg-surface px-1.5 py-0.5">{t(`k.map.evidence.${state}`)}</span>)}
  </span>
}

export function MyKnowledgeMap() {
  const personal = usePersonalKnowledge()
  const index = useKnowledgeIndex()
  return <>
    <WithKnowledgeIndex>{(data) => <KnowledgeRelations index={data} personal={personal} />}</WithKnowledgeIndex>
    {personal.status === 'ready' && !personal.failed.has('discoveries') ?
      <DiscoveryHistory records={personal.discoveries} index={index.status === 'ready' ? index.index : undefined} /> : null}
  </>
}

function KnowledgeRelations({ index, personal }: { index: KnowledgeIndex; personal: PersonalState }) {
  const t = useT()
  const pick = useLocalized()
  const [params, setParams] = useSearchParams()
  const requestedMode = params.get('mode')
  const mode: MapMode = requestedMode === 'expand' || requestedMode === 'complete' ? requestedMode : 'personal'
  const requestedType = params.get('type')
  const filter = requestedType === 'similar' || requestedType === 'complementary' || requestedType === 'different' ? requestedType : 'all'
  const selected = params.get('relation')
  const [discoveryRetry, setDiscoveryRetry] = useState<string>()
  const [passageQuery, setPassageQuery] = useState('')
  const passageId = params.get('passage')
  const conceptId = params.get('concept')
  const concept = conceptId ? lookup(index).concept.get(conceptId) : undefined
  useEffect(() => {
    if (!selected) return
    document.getElementById(`rel-${selected}`)?.scrollIntoView({ block: 'nearest' })
  }, [selected, mode, filter])
  const deferredRevision = usePlayer((state) => state.deferredRevision)
  const [deferred, setDeferred] = useState<DeferredFork[]>([])
  useEffect(() => {
    let current = true
    void deferredRepository.list().then((items) => { if (current) setDeferred(items) }, () => { if (current) setDeferred([]) })
    return () => { current = false }
  }, [deferredRevision])
  const projection = useMemo(() => personal.status === 'ready' ?
    projectPersonalMap(index, personal, deferred, !personal.failed.has('dismissed')) : undefined, [index, personal, deferred])
  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key)
    setParams(next, { preventScrollReset: true })
  }

  const visiblePassages = index.passages.filter((passage) => {
    if (conceptId && (!concept?.passageIds.includes(passage.id) || !resolveKnowledgeSource(passageSource(passage)))) return false
    return mode === 'complete' || (mode === 'expand' ? projection?.evidence.has(passage.id) : projection?.personalIds.has(passage.id))
  })
  const visibleIds = new Set(visiblePassages.map(({ id }) => id))
  const query = normalizeArabic(passageQuery)
  const listedPassages = query ? visiblePassages.filter((item) => {
    const content = catalogRepository.getContent(item.contentId)
    return normalizeArabic([content?.title.ar, content?.title.en, item.contentId, formatClock(item.startMs)].join(' ')).includes(query)
  }) : visiblePassages
  const mapRelations = index.relations.filter((relation) => visibleIds.has(relation.a) && visibleIds.has(relation.b))
  const relations = mapRelations.filter((relation) => filter === 'all' || relation.type === filter)
  const candidate = passageId && visibleIds.has(passageId) ? lookup(index).passage.get(passageId) : undefined
  const candidateSource = candidate && passageSource(candidate)
  const passage = candidate && candidateSource &&
    (!params.has('version') || candidateSource.versionId === params.get('version')) &&
    (!params.has('content') || candidateSource.contentId === params.get('content')) &&
    (!params.has('media') || candidateSource.mediaId === params.get('media')) ? candidate : undefined
  const saveRows = personal.status === 'ready' ? personal.saved.filter((item) => {
    if (passage) return matchesSavedPassage(item, passage)
    const linked = lookup(index).passage.get(item.passageId)
    return Boolean(concept && linked && visibleIds.has(linked.id) && matchesSavedPassage(item, linked))
  }) : []
  const displayedRelations = passage ? relations.filter((r) => r.a === passage.id || r.b === passage.id || r.id === selected) : relations
  const passageContent = passage ? resolveKnowledgeSource(passageSource(passage)) : undefined
  const remember = (id: string) => void knowledgeRepository.recordDiscovery(id, 'knowledge')
    .then(() => setDiscoveryRetry((failed) => failed === id ? undefined : failed), () => setDiscoveryRetry(id))
  const selectRelation = (id: string) => { update({ relation: id }); remember(id) }
  const selectPassage = (id: string) => {
    const item = lookup(index).passage.get(id)
    if (!item) return
    const source = passageSource(item)
    update({ passage: id, relation: null, version: source.versionId, content: source.contentId, media: source.mediaId ?? null })
  }

  return (
    <section aria-labelledby="knowledge-map-title" className="min-w-0 space-y-5">
      <h2 id="knowledge-map-title" className="text-h3 text-ink">{t('k.tab.map')}</h2>
      {discoveryRetry ? <div className="flex flex-wrap items-center gap-2 text-small text-error-ink">
        <span role="status">{t('k.mine.writeError')}</span><button type="button" onClick={() => remember(discoveryRetry)} className="min-h-11 underline">{t('state.retry')}</button>
      </div> : null}
      <SegmentedControl<MapMode> legend={t('k.map.mode')} value={mode} onChange={(value) => update({
        mode: value === 'personal' ? null : value, relation: null, passage: null, version: null, content: null, media: null, concept: null,
      })} options={[
        { value: 'personal', label: t('k.map.personal') },
        { value: 'expand', label: t('k.map.expand') },
        { value: 'complete', label: t('k.map.complete') },
      ]} />
      {conceptId ? <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-h4">{concept?.label ?? t('k.map.conceptUnavailable')}</h3>
        <button type="button" className="min-h-11 text-small text-accent-ink underline"
          onClick={() => update({ concept: null, passage: null, relation: null, version: null, content: null, media: null })}>
          {t('k.map.clearConcept')}
        </button>
      </div> : null}
      {personal.status === 'loading' && mode !== 'complete' ? <p role="status">{t('state.loading')}</p> : null}
      {personal.status === 'ready' && personal.failed.size ? <div className="flex flex-wrap items-center gap-2 text-small text-error-ink">
        <span role="status">{t('k.mine.partialError')}</span><button type="button" onClick={personal.retry} className="min-h-11 underline">{t('state.retry')}</button>
      </div> : null}
      {!visiblePassages.length && (mode === 'complete' || personal.status === 'ready') ? (
        <div className="rounded-lg border border-line p-4">
          <p>{t(mode === 'complete' ? 'k.explore.noRelations' : 'k.map.personalEmpty')}</p>
          <Link to={paths.app.explore} className="mt-2 inline-flex min-h-11 items-center text-accent-ink underline">{t('screen.APP-05.title')}</Link>
        </div>
      ) : null}
      {passageId && !passage && personal.status !== 'loading' ? <p role="status">{t('k.map.passageUnavailable')}</p> : null}
      {visiblePassages.length ? <>
        <p className="text-small text-ink-muted">{t('k.map.evidenceHint')}</p>
        <SegmentedControl<'all' | RelationType> legend={t('k.explore.relationsFilter')} value={filter}
          onChange={(value) => update({ type: value === 'all' ? null : value, relation: null })}
          options={(['all', 'similar', 'complementary', 'different'] as const).map((type) => ({
            value: type, label: `${t(type === 'all' ? 'k.explore.allRelations' : `k.type.${type}`)} (${type === 'all' ? mapRelations.length : mapRelations.filter((r) => r.type === type).length})`,
          }))} />
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div className="min-w-0 rounded-lg border border-line bg-surface p-3 sm:p-4">
            <KnowledgeMap index={index} visibleIds={visibleIds} relations={relations} selected={selected} selectedPassage={passage?.id ?? null}
              evidence={projection?.evidence} onSelect={selectRelation} onPassageSelect={selectPassage} />
            <details className="mt-3 border-t border-line pt-2">
              <summary className="min-h-11 cursor-pointer py-2 text-small font-medium text-accent-ink">{t('k.map.passages')} ({visiblePassages.length})</summary>
              <label className="mb-2 block space-y-1 text-small">
                <span>{t('k.map.findPassage')}</span>
                <input type="search" dir="auto" value={passageQuery} onChange={(event) => setPassageQuery(event.target.value)}
                  className="min-h-11 w-full rounded-md border border-line-strong bg-canvas px-3 text-ink" />
              </label>
              {!listedPassages.length ? <p role="status" className="text-small text-ink-muted">{t('k.mine.noResults')}</p> : null}
              <ul className="max-h-72 space-y-1 overflow-y-auto">
                {listedPassages.map((item) => {
                  const content = catalogRepository.getContent(item.contentId)
                  return <li key={item.id}>
                    <button type="button" aria-pressed={passage?.id === item.id} onClick={() => selectPassage(item.id)}
                      className="block min-h-11 w-full rounded border border-line px-2 py-1 text-start text-small [overflow-wrap:anywhere] aria-pressed:border-focus aria-pressed:bg-accent-soft">
                      {content?.versionId === item.versionId ? pick(content.title) : item.contentId} · <bdi dir="ltr">{formatClock(item.startMs)}</bdi>{' '}
                      <EvidenceLabels states={projection?.evidence.get(item.id) ?? []} />
                    </button>
                  </li>
                })}
              </ul>
            </details>
          </div>
          <div className="min-w-0 space-y-4">
            {passage ? <section aria-label={t('k.map.selectedPassage')} className="space-y-2 rounded-lg border border-focus bg-surface p-3 sm:p-4">
              <h3 className="text-h4">{t('k.map.selectedPassage')}</h3>
              <p className="break-all text-caption text-ink-muted"><bdi>{passage.contentId} · {passage.versionId}{passageContent ? ` · ${passageContent.audio.id}` : ''}</bdi></p>
              <EvidenceLabels states={projection?.evidence.get(passage.id) ?? []} />
              <QuoteBlock passage={passage} reviewStatus={index.episodes.find((e) => e.contentId === passage.contentId && e.versionId === passage.versionId)?.transcriptStatus} />
            </section> : null}
            {saveRows.length ? <section aria-label={t('k.map.associatedSaved')} className="space-y-2">
              <h3 className="text-h4">{t('k.map.associatedSaved')}</h3>
              <ul className="space-y-2">
                {saveRows.map((item) => <li key={item.id}>
                  <Link to={libraryItemLink(item.id)} className="block rounded border border-line bg-surface p-3 text-small text-accent-ink underline">
                    <span className="line-clamp-2" dir="auto">{item.quote ?? item.note}</span>
                    <span className="text-caption">{t('k.map.openSaved')}</span>
                  </Link>
                </li>)}
              </ul>
            </section> : null}
            <ul className="min-w-0 space-y-4" aria-label={t('k.explore.relations')}>
              {displayedRelations.map((r) => (
                <li key={r.id} id={`rel-${r.id}`} aria-current={selected === r.id || undefined} className={cn('scroll-mt-24 rounded-lg', selected === r.id && 'ring-2 ring-focus')}>
                  {projection?.opened.has(r.id) ? <EvidenceLabels states={['opened']} /> :
                    projection?.suggested.has(r.id) ? <EvidenceLabels states={['suggested']} /> : null}
                  <RelationCard index={index} relation={r} via="knowledge" selected={selected === r.id} />
                </li>
              ))}
            </ul>
            {!displayedRelations.length ? <p className="text-small text-ink-muted">{t('k.explore.noRelations')}</p> : null}
          </div>
        </div>
      </> : null}
    </section>
  )
}
