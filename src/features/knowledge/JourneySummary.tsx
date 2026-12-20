import { useEffect, useState } from 'react'
import { SearchX } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { ButtonLink } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { DeferredExploration } from '@/features/branching/DeferredExploration'
import { audioEngine } from '@/features/player/audioEngine'
import { coverageByMedia, formatClock } from '@/features/player/listeningMath'
import { usePlayer } from '@/features/player/playerStore'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { SessionEvidence } from '@/types/listening'
import { QuoteBlock } from './components'
import { heardCoverage, lookup } from './engine'
import { savedPassage, savedSource } from './source'
import { useKnowledgeIndex, usePersonalKnowledge } from './useKnowledge'

export function JourneySummary({ sessionId }: { sessionId: string }) {
  const t = useT()
  const revision = usePlayer((state) => state.progressRevision)
  const [loaded, setLoaded] = useState<{ id: string; evidence?: SessionEvidence }>()
  useEffect(() => {
    let current = true
    void audioEngine.summaryEvidence(sessionId).then(
      (evidence) => { if (current) setLoaded({ id: sessionId, evidence }) },
      () => { if (current) setLoaded({ id: sessionId }) },
    )
    return () => { current = false }
  }, [sessionId, revision])
  if (loaded?.id !== sessionId) return <p role="status" className="py-8 text-small text-ink-muted">{t('state.loading')}</p>
  if (!loaded.evidence) return (
    <StateView headingLevel="h1" icon={<SearchX />} title={t('k.sum.notFound.title')} body={t('k.sum.notFound.body')}
      action={<ButtonLink to={paths.app.knowledgeTab('library')}>{t('screen.APP-07.title')}</ButtonLink>} />
  )
  return <Summary evidence={loaded.evidence} />
}

function Summary({ evidence }: { evidence: SessionEvidence }) {
  const { session, intervals, events } = evidence
  const t = useT()
  const pick = useLocalized()
  const knowledge = useKnowledgeIndex()
  const personal = usePersonalKnowledge()
  const content = catalogRepository.getContent(session.contentId)
  const origin = content?.versionId === session.versionId ? content : undefined
  const groups = coverageByMedia(intervals)
  const originalMs = coverageByMedia(intervals.filter((i) => !i.branch)).reduce((sum, group) => sum + group.uniqueMs, 0)
  const branchMs = coverageByMedia(intervals.filter((i) => i.branch)).reduce((sum, group) => sum + group.uniqueMs, 0)
  const wallMs = intervals.reduce((sum, interval) => sum + interval.wallMs, 0)
  const mediaMs = intervals.reduce((sum, range) => sum + range.endMs - range.startMs, 0)
  const index = knowledge.status === 'ready' ? knowledge.index : undefined
  const approved = index?.episodes.filter((episode) => episode.transcriptStatus === 'human-verified') ?? []
  const approvedRanges = intervals.filter((range) => approved.some((episode) =>
    episode.contentId === range.contentId && episode.versionId === range.versionId))
  const claims = index ? [...heardCoverage(index, approvedRanges)]
    .filter(([, coverage]) => coverage >= 1)
    .map(([id]) => lookup(index).passage.get(id)!)
    .filter((passage) => Boolean(passage && catalogRepository.getContent(passage.contentId)?.versionId === passage.versionId)) : []
  const saved = personal.status === 'ready' ? personal.saved.filter((item) => item.sessionId === session.id) : []

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <PageHeader title={t('k.sum.title')} description={origin ? pick(origin.title) : session.contentId} />
      <section aria-labelledby="sum-heard" className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <h2 id="sum-heard" className="text-h3 text-ink">{t('k.sum.heard')}</h2>
        <p className="mt-2 text-body text-ink"><bdi>{formatClock(originalMs)}</bdi> · {t('branch.original')}
          {origin?.audio ? <> · <bdi>{Math.round(originalMs / origin.audio.durationMs * 100)}%</bdi> {t('k.sum.coverage')}</> : null}
        </p>
        <p>{t('k.sum.branchCoverage')} · <bdi>{formatClock(branchMs)}</bdi></p>
        <p>{t('branch.wallTime')} · <bdi>{formatClock(wallMs)}</bdi></p>
        <p>{t('k.sum.mediaTime')} · <bdi>{formatClock(mediaMs)}</bdi></p>
        {groups.length ? <h3 className="mt-4 text-h4">{t('k.sum.sources')}</h3> : null}
        <ul className="mt-2 space-y-2 text-small">
          {groups.map(({ source, uniqueMs }) => {
            const record = catalogRepository.getContent(source.contentId)
            return <li key={JSON.stringify([source.contentId, source.versionId, source.mediaId])} data-testid="session-media-evidence">
              {record?.versionId === source.versionId && record ? pick(record.title) : source.contentId}
              {' · '}<bdi>{source.versionId}</bdi> · <bdi>{source.mediaId}</bdi> · <bdi>{formatClock(uniqueMs)}</bdi>
            </li>
          })}
        </ul>
      </section>
      {events.length ? (
        <section aria-labelledby="sum-events">
          <h2 id="sum-events" className="text-h3 text-ink">{t('branch.path')}</h2>
          <ol className="mt-2 space-y-2 border-s border-line ps-4 text-small">
            {events.map((event) => {
              const record = catalogRepository.getContent(event.contentId)
              return <li key={event.order} data-event={event.kind}>
                {t(`branch.event.${event.kind}`)} · {record?.versionId === event.versionId ? pick(record.title) : event.contentId}
                {' · '}<bdi>{formatClock(event.positionMs)}</bdi>
                {event.decision ? <> · {t(`branch.reason.${event.decision.reason}`)} · {typeof event.decision.choice === 'object'
                  ? <bdi>{event.decision.choice.optionId}</bdi>
                  : t(event.decision.choice === 'defer' ? 'branch.deferred.label' : 'branch.continued')}</> : null}
              </li>
            })}
          </ol>
        </section>
      ) : null}
      <section aria-labelledby="sum-sources">
        <h2 id="sum-sources" className="text-h3 text-ink">{t('k.sum.topics')}</h2>
        {claims.length ? <ul className="mt-2 space-y-3">{claims.map((passage) => <li key={passage.id}><QuoteBlock passage={passage} /></li>)}</ul>
          : <p role="status" className="mt-2 text-small text-ink-muted">{t('k.sum.insufficient')}</p>}
      </section>
      <section aria-labelledby="sum-saved">
        <h2 id="sum-saved" className="text-h3 text-ink">{t('k.sum.saved')}</h2>
        {!saved.length ? <p className="mt-2 text-small text-ink-muted">{t('k.sum.noSaved')}</p>
          : <ul className="mt-2 grid gap-3 md:grid-cols-2">{saved.map((item) => {
            const passage = savedPassage(index, item)
            return <li key={item.id}>{passage
              ? <QuoteBlock compact passage={passage} source={savedSource(item)} showIdentity reviewStatus={index?.episodes.find((episode) =>
                episode.contentId === item.contentId && episode.versionId === item.versionId)?.transcriptStatus}
                startMs={item.startMs} endMs={item.endMs} text={item.quote ?? item.note}
                label={t(item.kind === 'quote' ? 'k.mine.quote' : 'k.mine.idea')} />
              : <p dir="auto">{item.note || item.quote}</p>}</li>
          })}</ul>}
      </section>
      <DeferredExploration contentId={session.contentId} originSessionId={session.id} />
    </div>
  )
}
