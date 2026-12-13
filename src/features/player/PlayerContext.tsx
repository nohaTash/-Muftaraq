import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Sparkles } from 'lucide-react'
import { KnowledgeItem } from '@/features/content-details/ContentKnowledge'
import { assistantDraftTarget, type KnowledgeRecord } from '@/features/content-details/detailsData'
import { activeClip } from '@/features/branching/branchingEngine'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import type { Content } from '@/types/media'
import type { ListeningInterval } from '@/types/listening'
import { cn } from '@/utils/cn'
import { audioEngine } from './audioEngine'
import { coveredMs, formatClock, segmentAt } from './listeningMath'
import { SourceAttribution } from './PlayerBits'
import { usePlayer } from './playerStore'

/** Public content anchors for future explicit save and the current editable draft handoff. */
export interface PlayerAnchor {
  contentId: string
  versionId: string
  originalMs: number
  clipId?: string
  clipMs?: number
  segmentId?: string
}

export function PlayerContext({ content, current, knowledge = [] }: {
  content: Content
  current?: ReturnType<typeof activeClip>
  knowledge?: readonly KnowledgeRecord[]
}) {
  const t = useT()
  const pick = useLocalized()
  const originalMs = usePlayer((state) => state.originalMs)
  const position = usePlayer((state) => state.positionMs)
  const segment = segmentAt(content.segments, originalMs)
  const title = current ? pick(current.clip.title) : segment ? pick(segment.title) : null
  const media = current?.clip.media ?? content.audio
  const startMs = current?.clip.startMs ?? segment?.startMs ?? 0
  const endMs = current?.clip.endMs ?? segment?.endMs ?? 0
  const text = t('branch.draft.question').replace('{title}', () => pick(content.title))
  const anchor: PlayerAnchor = { contentId: content.id, versionId: content.versionId, originalMs, clipId: current?.clip.id, clipMs: current ? position : undefined, segmentId: current ? undefined : segment?.id }
  const contextKnowledge = current || !segment ? [] : knowledge.filter(({ evidence }) =>
    evidence.contentId === content.id && evidence.versionId === content.versionId &&
    (evidence.segmentId === segment.id || (evidence.timestampMs !== undefined && evidence.timestampMs >= segment.startMs && evidence.timestampMs < segment.endMs)),
  )

  return (
    <section aria-labelledby="player-context-title" className="min-w-0 rounded-lg border border-line bg-surface p-4">
      <h2 id="player-context-title" className="text-h3 text-ink">{t('branch.context')}</h2>
      {title ? (
        <div className="mt-3">
          <p className="text-caption text-accent-ink">{t(current ? 'branch.current' : 'player.currentSegment')}</p>
          <p className="text-h4 text-ink">{current ? current.option.path.clips.indexOf(current.clip) + 1 : (segment?.index ?? 0) + 1}. {title}</p>
          {endMs > startMs ? <p className="mt-1 text-caption text-ink-muted"><bdi>{formatClock(Math.min(endMs, position) - startMs)} / {formatClock(endMs - startMs)}</bdi></p> : null}
        </div>
      ) : null}
      {current ? <p className="mt-2 text-caption text-ink-muted">{t('branch.originalPosition')} <bdi>{formatClock(originalMs)} / {formatClock(content.audio?.durationMs ?? 0)}</bdi></p> : null}
      <PlaybackEvidence />
      {media ? <SourceAttribution license={media.license} className="mt-4" /> : null}
      {contextKnowledge.length ? <ul className="mt-3 divide-y divide-line">{contextKnowledge.map((item) => <KnowledgeItem key={item.id} {...item} />)}</ul>
        : <p className="mt-3 text-small text-ink-muted">{t('branch.knowledgePending')}</p>}
      <Link to={assistantDraftTarget(content, text)} state={{ playerAnchor: anchor }} className="mt-2 inline-flex min-h-11 items-center gap-2 text-small text-ai-ink underline">
        <Sparkles className="size-4 shrink-0" aria-hidden="true" />{t('branch.draft')}
      </Link>
      <p className="text-caption text-ink-muted">{t('branch.savePending')}</p>
    </section>
  )
}

function PlaybackEvidence() {
  const t = useT()
  const sessionId = usePlayer((state) => state.sessionId)
  const revision = usePlayer((state) => state.progressRevision)
  const [evidence, setEvidence] = useState<{ id: string; intervals: ListeningInterval[] }>()
  useEffect(() => {
    if (!sessionId) return
    let active = true
    void audioEngine.summaryEvidence(sessionId).then((value) => {
      if (value && active) setEvidence({ id: sessionId, intervals: value.intervals })
    }, () => {})
    return () => { active = false }
  }, [sessionId, revision])
  if (!evidence?.intervals.length || evidence.id !== sessionId) return null
  const wallTime = evidence.intervals.reduce((sum, interval) => sum + interval.wallMs, 0)
  const coverage = coveredMs(evidence.intervals.filter((interval) => !interval.branch))
  return (
    <dl className="mt-3 grid gap-y-1 text-caption text-ink-muted">
      <div className="flex flex-wrap justify-between gap-x-3"><dt>{t('branch.wallTime')}</dt><dd><bdi>{formatClock(wallTime)}</bdi></dd></div>
      <div className="flex flex-wrap justify-between gap-x-3"><dt>{t('branch.coverage')}</dt><dd><bdi>{formatClock(coverage)}</bdi></dd></div>
    </dl>
  )
}

export function SegmentList({ content }: { content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const currentId = usePlayer((state) => segmentAt(content.segments, state.originalMs)?.id)
  const pending = usePlayer((state) => Boolean(state.branch.pending))
  if (!content.segments.length) return null
  return (
    <section aria-labelledby="segments-title">
      <h2 id="segments-title" className="mb-2 text-h4 text-ink">{t('content.segments')}</h2>
      <ol className="divide-y divide-line">
        {content.segments.map((segment) => (
          <li key={segment.id}>
            <button type="button" disabled={pending} aria-current={segment.id === currentId || undefined}
              onClick={() => audioEngine.seek(segment.startMs)}
              className={cn('pressable flex min-h-11 w-full items-center gap-2 rounded-sm px-2 py-2 text-start text-small disabled:opacity-65', segment.id === currentId ? 'bg-elevated text-ink' : 'text-ink-muted hover:bg-elevated')}>
              <bdi>{segment.index + 1}.</bdi>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{pick(segment.title)}</span>
              <bdi>{formatClock(segment.startMs)}</bdi>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
