import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { BookmarkPlus, Layers, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { CollapsiblePanel } from '@/components/ui/CollapsiblePanel'
import { assistantDraftTarget } from '@/features/content-details/detailsData'
import { formatClock, segmentAt } from '@/features/player/listeningMath'
import type { PlayerAnchor } from '@/features/player/PlayerContext'
import { usePlayer } from '@/features/player/playerStore'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'
import { paths } from '@/routes/paths'
import type { KnowledgeConcept, KnowledgeIndex } from '@/types/knowledge'
import type { Content } from '@/types/media'
import { ConceptChips, NextIdeaCard, RelationCard, WithKnowledgeIndex } from './components'
import { contentLines, heardCoverage, lineAt, lookup, passageAt, suggestNext } from './engine'
import { saveAtMoment } from './saveActions'
import { transcriptReviewLabel } from './source'
import { usePersonalKnowledge } from './useKnowledge'

/**
 * "This section" (هذا القسم): everything about the part of the episode playing now, in one panel —
 * its title and progress, what is being said (save it as a quote), the section's concepts,
 * what links to it in other episodes, the next idea, and asking the assistant about it.
 * Episode-wide facts (licence, listening totals) live under the media and in the journey summary.
 */
export function PlayerKnowledge({ content }: { content: Content }) {
  return <WithKnowledgeIndex>{(index) => <Panel index={index} content={content} />}</WithKnowledgeIndex>
}

function Panel({ index, content }: { index: KnowledgeIndex; content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const originalMs = usePlayer((s) => s.originalMs)
  const sessionId = usePlayer((s) => s.sessionId)
  const segment = segmentAt(content.segments, originalMs)
  const indexed = index.episodes.find((e) => e.contentId === content.id && e.versionId === content.versionId)
  const passage = indexed ? passageAt(index, content.id, originalMs, content.versionId, content.audio?.id) : undefined
  const cue = passage ? lineAt(contentLines(index, content.id, content.versionId, content.audio?.id), originalMs) : undefined
  const relations = passage ? lookup(index).relationsByPassage.get(passage.id) ?? [] : []
  const concepts = useMemo(() => (indexed && segment ? sectionConcepts(index, content, segment.startMs, segment.endMs) : []),
    [index, indexed, content, segment])
  const title = segment ? pick(segment.title) : ''
  const anchor: PlayerAnchor = { contentId: content.id, versionId: content.versionId, originalMs, segmentId: segment?.id }

  return (
    <CollapsiblePanel storageKey="this-section" icon={<Layers aria-hidden="true" />} title={t('k.section.title')}>
    <div className="space-y-5 p-3 sm:p-4">
      {segment ? (
        <div>
          <p className="text-caption text-accent-ink">
            {t('k.section.of').replace('{n}', String(segment.index + 1)).replace('{total}', String(content.segments.length))}
          </p>
          <p className="mt-0.5 text-h4 text-balance text-ink [overflow-wrap:anywhere]">{title}</p>
          <SectionProgress startMs={segment.startMs} endMs={segment.endMs} atMs={originalMs} />
        </div>
      ) : null}

      {indexed ? (
        <div>
          <h3 className="text-small font-medium text-ink-muted">{t('k.nowSaying')}</h3>
          {cue ? (
            <>
              <p data-testid="now-saying" dir="rtl" lang="ar" aria-live="off" className="mt-1 text-body-lg text-ink [overflow-wrap:anywhere]">«{cue.text}»</p>
              <p className="mt-1 text-caption text-ink-muted">{t(transcriptReviewLabel(indexed.transcriptStatus))}</p>
            </>
          ) : (
            <p className="mt-1 text-small text-ink-muted">{t('k.saved.noTranscript')}</p>
          )}
          <div className="mt-2"><SaveQuote index={index} content={content} originalMs={originalMs} disabled={!cue} /></div>
        </div>
      ) : null}

      {concepts.length ? <ConceptChips concepts={concepts} label={t('k.section.concepts')} /> : null}

      {indexed ? (
        <div>
          <h3 className="text-h4 text-ink">{t('k.relatedElsewhere')}</h3>
          {relations.length ? (
            <ul className="mt-2 space-y-3">
              {relations.slice(0, 3).map((r) => <li key={r.id}><RelationCard index={index} relation={r} via="player" fromPassageId={passage!.id} /></li>)}
            </ul>
          ) : (
            <p className="mt-1 text-small text-ink-muted">{t('k.noRelatedHere')}</p>
          )}
        </div>
      ) : null}

      {indexed ? <NextIdea index={index} /> : null}

      <div className="flex flex-wrap gap-x-5 gap-y-1">
        {title ? (
          <Link to={assistantDraftTarget(content, title)} state={{ playerAnchor: anchor }}
            className="inline-flex min-h-11 items-center gap-2 text-small font-medium text-ai-ink underline">
            <Sparkles className="size-4 shrink-0" aria-hidden="true" />{t('k.section.ask')}
          </Link>
        ) : null}
        {sessionId ? (
          <Link to={paths.app.summary(sessionId)} className="inline-flex min-h-11 items-center text-small font-medium text-accent-ink underline">
            {t('k.sum.open')}
          </Link>
        ) : null}
      </div>
    </div>
    </CollapsiblePanel>
  )
}

/** Where the listener is inside the current section: a thin bar and "elapsed / length". */
function SectionProgress({ startMs, endMs, atMs }: { startMs: number; endMs: number; atMs: number }) {
  const length = Math.max(0, endMs - startMs)
  if (!length) return null
  const elapsed = Math.min(length, Math.max(0, atMs - startMs))
  return (
    <div className="mt-2 flex items-center gap-3">
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-elevated" aria-hidden="true">
        <div className="h-full rounded-full bg-accent" style={{ width: `${(elapsed / length) * 100}%` }} />
      </div>
      <bdi dir="ltr" className="text-caption tabular-nums text-ink-muted">{formatClock(elapsed)} / {formatClock(length)}</bdi>
    </div>
  )
}

/** The concepts that recur across this section's passages, most frequent first. */
function sectionConcepts(index: KnowledgeIndex, content: Content, startMs: number, endMs: number): KnowledgeConcept[] {
  const l = lookup(index)
  const count = new Map<string, number>()
  for (const p of l.byContent.get(content.id) ?? []) {
    if (p.versionId !== content.versionId || (p.mediaId && p.mediaId !== content.audio?.id) || p.endMs <= startMs || p.startMs >= endMs) continue
    for (const id of p.conceptIds) count.set(id, (count.get(id) ?? 0) + 1)
  }
  return [...count].toSorted((a, b) => b[1] - a[1]).map(([id]) => l.concept.get(id)).filter((c): c is KnowledgeConcept => Boolean(c)).slice(0, 6)
}

function SaveQuote({ index, content, originalMs, disabled }: { index: KnowledgeIndex; content: Content; originalMs: number; disabled: boolean }) {
  const t = useT()
  const [message, setMessage] = useState<{ key: TranslationKey; tone: 'ok' | 'info' | 'error' } | null>(null)
  const [busy, setBusy] = useState(false)

  const run = async () => {
    setBusy(true)
    try {
      // Saving never pauses playback (spec APP-03: "Save without pause").
      const result = await saveAtMoment(index, { contentId: content.id, versionId: content.versionId, mediaId: content.audio?.id, originalMs, sessionId: usePlayer.getState().sessionId }, 'quote', '')
      if (result.status === 'saved') setMessage({ key: 'k.saved.quote', tone: 'ok' })
      else if (result.status === 'duplicate') setMessage({ key: 'k.saved.duplicate', tone: 'info' })
      else setMessage({ key: 'k.saved.noTranscript', tone: 'info' })
    } catch {
      setMessage({ key: 'k.saved.error', tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <Button variant="secondary" size="sm" disabled={disabled || busy} onClick={() => void run()}>
        <BookmarkPlus aria-hidden="true" />
        {t('k.save.quote')}
      </Button>
      <p role="status" aria-live="polite" className={message ? `mt-2 text-small ${message.tone === 'error' ? 'text-error-ink' : message.tone === 'ok' ? 'text-success-ink' : 'text-ink-muted'}` : 'sr-only'}>
        {message ? t(message.key) : ''}
        {message?.tone === 'ok' ? <> · <Link to={paths.app.knowledgeTab('library')} className="underline">{t('k.openKnowledge')}</Link></> : null}
      </p>
    </div>
  )
}

/** Feature 8 in the player: one suggestion, refreshed as the listener hears and saves more. */
export function NextIdea({ index }: { index: KnowledgeIndex }) {
  const t = useT()
  // Re-read as listening progresses (the engine writes intervals every ~5 s).
  const bucket = usePlayer((s) => Math.floor(s.originalMs / 15_000))
  const personal = usePersonalKnowledge(bucket)
  if (personal.status !== 'ready' || personal.failed.has('dismissed')) return null
  const coverage = heardCoverage(index, personal.intervals)
  const [first] = suggestNext(index, coverage, personal.saved, personal.dismissed, 1)
  if (!first) return <p className="text-small text-ink-muted">{coverage.size || personal.saved.length ? t('k.next.none') : t('k.next.empty')}</p>
  return <NextIdeaCard key={first.id} suggestion={first} />
}
