import { useEffect, useState } from 'react'
import { Map as MapIcon, SearchX } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { ButtonLink } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { audioEngine } from '@/features/player/audioEngine'
import { coveredMs, formatClock } from '@/features/player/listeningMath'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { knowledgeRepository } from '@/services/repositories/knowledgeRepository'
import { usePreferences } from '@/stores/preferencesStore'
import type { KnowledgeConcept, KnowledgeIndex, KnowledgeRelation } from '@/types/knowledge'
import type { ListeningInterval, ListeningSession } from '@/types/listening'
import { ConceptChips, NextIdeaCard, QuoteBlock, RelationCard, WithKnowledgeIndex } from './components'
import { HEARD, heardCoverage, lookup, suggestNext } from './engine'
import { useKnowledgeRevision, usePersonalKnowledge } from './useKnowledge'

type Evidence = { status: 'loading' } | { status: 'missing' } | { status: 'ready'; session: ListeningSession; intervals: ListeningInterval[] }

/**
 * Journey summary (APP-04): built only from what was actually heard in this session (spec: union of
 * listened intervals, never the last position), what was saved during it, and the relations it opened.
 */
export function JourneySummary({ sessionId }: { sessionId: string }) {
  const t = useT()
  const [evidence, setEvidence] = useState<Evidence>({ status: 'loading' })
  useEffect(() => {
    let alive = true
    audioEngine.summaryEvidence(sessionId)
      .then((value) => alive && setEvidence(value ? { status: 'ready', ...value } : { status: 'missing' }))
      .catch(() => alive && setEvidence({ status: 'missing' }))
    return () => {
      alive = false
    }
  }, [sessionId])

  if (evidence.status === 'loading') return <p role="status" className="py-8 text-small text-ink-muted">{t('state.loading')}</p>
  if (evidence.status === 'missing') {
    return <StateView headingLevel="h1" icon={<SearchX />} title={t('k.sum.notFound.title')} body={t('k.sum.notFound.body')}
      action={<ButtonLink to={paths.app.knowledge}>{t('screen.APP-07.title')}</ButtonLink>} />
  }
  return <WithKnowledgeIndex>{(index) => <Summary index={index} session={evidence.session} intervals={evidence.intervals} />}</WithKnowledgeIndex>
}

function Summary({ index, session, intervals }: { index: KnowledgeIndex; session: ListeningSession; intervals: ListeningInterval[] }) {
  const t = useT()
  const pick = useLocalized()
  const locale = usePreferences((s) => s.locale)
  const personal = usePersonalKnowledge()
  const l = lookup(index)
  const content = catalogRepository.getContent(session.contentId)
  const original = intervals.filter((i) => !i.branch && i.contentId === session.contentId)
  const heardMs = coveredMs(original)
  const durationMs = content?.audio?.durationMs ?? 0
  const coverage = heardCoverage(index, original)
  const heard = [...coverage].filter(([, c]) => c >= HEARD).map(([id]) => l.passage.get(id)!).filter(Boolean).toSorted((a, b) => a.startMs - b.startMs)
  const heardIds = new Set(heard.map((p) => p.id))
  const topicCount = new Map<string, number>()
  for (const p of heard) for (const c of p.conceptIds) topicCount.set(c, (topicCount.get(c) ?? 0) + 1)
  const topics = [...topicCount].toSorted((a, b) => b[1] - a[1]).map(([id]) => l.concept.get(id)).filter((c): c is KnowledgeConcept => Boolean(c)).slice(0, 10)
  const started = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : 'en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(session.startedAt))

  const touching = (r: KnowledgeRelation) => heardIds.has(r.a) || heardIds.has(r.b)
  const ready = personal.status === 'ready' ? personal : undefined
  const savedHere = ready?.saved.filter((s) => s.sessionId === session.id) ?? []
  const discoveredIds = new Set(ready?.discoveries.map((d) => d.relationId) ?? [])
  const discovered = index.relations.filter((r) => discoveredIds.has(r.id) && touching(r))
  const available = index.relations.filter((r) => !discoveredIds.has(r.id) && touching(r))
  const suggestion = ready ? suggestNext(index, coverage, savedHere, ready.dismissed, 1)[0] : undefined

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <PageHeader title={t('k.sum.title')} description={`${content ? pick(content.title) : session.contentId} · ${started}`} />

      <section aria-labelledby="sum-heard" className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <h2 id="sum-heard" className="text-h3 text-ink">{t('k.sum.heard')}</h2>
        {heardMs > 0 ? (
          <>
            <p className="mt-2 text-body text-ink">
              <bdi className="tabular-nums">{formatClock(heardMs)}</bdi>
              {durationMs ? <> · <bdi className="tabular-nums">{Math.round((heardMs / durationMs) * 100)}%</bdi> {t('k.sum.coverage')}</> : null}
              {' · '}<bdi className="tabular-nums">{heard.length}</bdi> {t('k.sum.passages')}
            </p>
            <p className="mt-1 text-small text-ink-muted">{t('branch.wallTime')} <bdi dir="ltr" className="tabular-nums">{formatClock(original.reduce((sum, i) => sum + i.wallMs, 0))}</bdi></p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-elevated" aria-hidden="true">
              <div className="brand-path h-full" style={{ width: `${durationMs ? Math.min(100, (heardMs / durationMs) * 100) : 0}%` }} />
            </div>
            <p className="mt-2 text-caption text-ink-muted">{t('k.sum.partial')}</p>
            {topics.length ? <div className="mt-4"><ConceptChips concepts={topics} label={t('k.sum.topics')} /></div> : null}
          </>
        ) : <p className="mt-2 text-small text-ink-muted">{t('k.sum.nothingHeard')}</p>}
      </section>

      <section aria-labelledby="sum-saved" className="min-w-0">
        <h2 id="sum-saved" className="text-h3 text-ink">{t('k.sum.saved')}</h2>
        {savedHere.length ? (
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {savedHere.map((s) => {
              const passage = l.passage.get(s.passageId)
              return passage ? (
                <li key={s.id}>
                  <QuoteBlock compact passage={passage} startMs={s.startMs} endMs={s.endMs} text={s.quote ?? s.note}
                    label={t(s.kind === 'quote' ? 'k.mine.quote' : 'k.mine.idea')} />
                </li>
              ) : null
            })}
          </ul>
        ) : <p className="mt-2 text-small text-ink-muted">{t('k.sum.noSaved')}</p>}
      </section>

      <section aria-labelledby="sum-relations" className="min-w-0">
        <h2 id="sum-relations" className="flex items-center gap-2 text-h3 text-ink"><MapIcon className="size-5 text-accent-ink" aria-hidden="true" />{t('k.sum.discovered')}</h2>
        {discovered.length ? (
          <ul className="mt-3 space-y-4">{discovered.map((r) => <li key={r.id}><RelationCard index={index} relation={r} via="knowledge" /></li>)}</ul>
        ) : null}
        {available.length ? (
          <>
            <h3 className="mt-5 text-h4 text-ink">{t('k.sum.available')}</h3>
            <ul className="mt-3 space-y-4">{available.slice(0, 4).map((r) => <li key={r.id}><RelationCard index={index} relation={r} via="knowledge" /></li>)}</ul>
          </>
        ) : null}
        {!discovered.length && !available.length ? <p className="mt-2 text-small text-ink-muted">{t('k.sum.noRelations')}</p> : null}
      </section>

      {suggestion ? (
        <NextIdeaCard suggestion={suggestion}
          onDismiss={(id) => void knowledgeRepository.dismissSuggestion(id).then(() => useKnowledgeRevision.getState().bump())} />
      ) : null}
    </div>
  )
}
