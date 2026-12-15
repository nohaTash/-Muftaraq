import { useState } from 'react'
import { ArrowUpRight, CircleCheck, Play, RotateCcw, ScrollText } from 'lucide-react'
import { Button, ButtonLink, buttonClasses } from '@/components/ui/Button'
import { getBranchGraph } from '@/features/branching/branchingEngine'
import { audioEngine } from '@/features/player/audioEngine'
import { ListeningPathTabs } from '@/features/player/ListeningPathTabs'
import { formatClock, segmentAt } from '@/features/player/listeningMath'
import { usePlayer } from '@/features/player/playerStore'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import type { ListeningMode } from '@/types/listening'
import { canPlayContent, type Content } from '@/types/media'
import { cn } from '@/utils/cn'
import { segmentCoverage } from './detailsData'
import type { useDetailsPlayback } from './useDetailsPlayback'

type Playback = ReturnType<typeof useDetailsPlayback>

export function ContentPlaybackActions({ content, playback }: { content: Content; playback: Playback }) {
  const t = useT()
  const { history, historyFailed, playFailed, pending, playing, quotaReached, start } = playback
  const readAction = content.text ? <a href="#details-full-text" className={buttonClasses('secondary', 'md', 'max-w-full whitespace-normal!')}><ScrollText aria-hidden="true" />{t('details.read')}</a> : null
  // Normal vs interactive path, for episodes with linked deeper episodes. While this episode is loaded the player's mode is the truth.
  const deep = !getBranchGraph(content) && Boolean(content.deepDives?.length)
  const engineMode = usePlayer((s) => (s.contentId === content.id ? s.branch.mode : null))
  const [chosen, setChosen] = useState<ListeningMode>('free')
  const pathMode = engineMode ?? chosen
  const choosePath = (mode: ListeningMode) => { setChosen(mode); if (engineMode) audioEngine.setMode(mode) }
  const withPath = (options?: Parameters<typeof start>[0]) => (deep ? { ...options, mode: pathMode } : options)
  if (!canPlayContent(content)) {
    return readAction ? (
      <div className="mt-4">{readAction}</div>
    ) : (
      <div className="mt-4 space-y-2">
        <Button disabled aria-describedby="audio-unavailable"><Play aria-hidden="true" />{t('content.play')}</Button>
        <p id="audio-unavailable" className="text-small text-ink-muted">{t(content.playbackRestricted ? 'details.restricted' : 'content.audioUnavailable.body')}</p>
      </div>
    )
  }

  const progress = history?.progress
  const ready = Boolean(history || historyFailed)
  const canResume = Boolean(progress && !progress.completed && progress.positionMs > 0)
  const duration = progress?.durationMs || content.audio.durationMs
  const wallMs = history?.intervals.reduce((total, interval) => total + interval.wallMs, 0) ?? 0
  const graph = getBranchGraph(content)
  return (
    <div className="mt-4">
      {deep ? <div className="mb-3"><ListeningPathTabs value={pathMode} onChange={choosePath} /></div> : null}
      <div className="flex flex-wrap items-center gap-2" aria-busy={pending || undefined}>
        {playing ? (
          <ButtonLink to={paths.app.player} className="max-w-full whitespace-normal!">{t('player.open')}<ArrowUpRight className="rtl:-scale-x-100" aria-hidden="true" /></ButtonLink>
        ) : (
          <Button className="max-w-full whitespace-normal!" disabled={pending || quotaReached || !ready} onClick={() => void start(withPath(progress?.completed ? { fromStart: true } : undefined))}>
            {progress?.completed ? <RotateCcw aria-hidden="true" /> : <Play fill="currentColor" aria-hidden="true" />}
            <span className="min-w-0 [overflow-wrap:anywhere]">{canResume && progress ? <>{t('content.resume')} <bdi>{formatClock(progress.positionMs)}</bdi></> : t(progress?.completed ? 'details.replay' : 'content.play')}</span>
          </Button>
        )}
        {canResume || playing ? <Button variant="secondary" className="max-w-full whitespace-normal!" disabled={pending || quotaReached} onClick={() => void start(withPath({ fromStart: true }))}><RotateCcw aria-hidden="true" /><span className="min-w-0 [overflow-wrap:anywhere]">{t('content.fromStart')}</span></Button> : null}
        {graph && !playing ? <Button variant="secondary" className="max-w-full whitespace-normal!" disabled={pending || quotaReached || !ready}
          onClick={() => void start({ mode: 'interactive' })}>{t('player.mode.interactive')}</Button> : null}
        {readAction}
      </div>
      {!ready && !playing ? <p role="status" className="mt-2 text-caption text-ink-muted">{t('state.loading')}</p> : null}
      {quotaReached ? <p role="status" className="mt-2 text-small text-warning-ink">{t('player.state.quota')}</p> : null}
      {playFailed ? <p role="alert" className="mt-2 text-small text-error-ink">{t('home.playUnavailable')}</p> : null}
      {historyFailed ? <p role="status" className="mt-2 text-small text-ink-muted">{t('home.progressUnavailable')}</p> : null}
      {progress?.completed ? (
        <p className="mt-3 flex items-center gap-1.5 text-small text-success-ink"><CircleCheck className="size-4" aria-hidden="true" />{t('content.completed')}</p>
      ) : canResume && progress && duration > 0 ? (
        <div className="mt-4 space-y-1.5">
          <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-caption text-ink-muted">
            <span>{t('details.resumePosition')}</span><bdi className="tabular-nums">{formatClock(progress.positionMs)} / {formatClock(duration)}</bdi>
          </p>
          <progress value={progress.positionMs} max={duration} aria-label={t('details.resumePosition')} className="block h-1.5 w-full accent-accent" />
        </div>
      ) : null}
      {wallMs > 0 ? <p className="mt-2 text-caption text-ink-muted">{t('details.listenedThisSession')} <bdi>{formatClock(wallMs)}</bdi></p> : null}
    </div>
  )
}

export function ContentSegments({ content, playback }: { content: Content; playback: Playback }) {
  const t = useT()
  const pick = useLocalized()
  const currentId = usePlayer((s) => s.contentId === content.id && !s.branch.active ? segmentAt(content.segments, s.originalMs)?.id : undefined)
  if (!content.segments.length) return null
  const playable = canPlayContent(content)
  const { history, pending, quotaReached, start } = playback

  return (
    <section aria-labelledby="details-segments" className="min-w-0 border-t border-line pt-5">
      <h2 id="details-segments" className="text-h2 text-ink">{t('content.segments')}</h2>
      {content.origin === 'real' ? <p className="mt-1 text-small text-ink-muted">{t('content.segmentsNeutral')}</p> : null}
      {quotaReached && playable ? <p className="mt-2 text-small text-warning-ink">{t('details.segmentQuota')}</p> : null}
      <ol className="mt-3 divide-y divide-line border-y border-line">
        {content.segments.toSorted((a, b) => a.index - b.index).map((segment) => {
          const title = pick(segment.title)
          const duration = segment.endMs - segment.startMs
          const coverage = history?.intervals.length ? segmentCoverage(segment, history.intervals.filter((interval) => !interval.branch)) : 0
          const current = segment.id === currentId
          return (
            <li key={segment.id} aria-current={current || undefined} className={cn('relative grid grid-cols-[1.65rem_minmax(0,1fr)] items-start gap-x-2.5 gap-y-2 px-2 py-3.5 lg:grid-cols-[1.8rem_minmax(0,1fr)_minmax(0,1.45fr)] lg:items-center', current && 'bg-accent-soft/45')}>
              {current ? <span className="brand-path absolute inset-y-2 start-0 w-0.5" aria-hidden="true" /> : null}
              <bdi aria-hidden="true" className="text-caption font-medium text-accent-ink tabular-nums">{String(segment.index + 1).padStart(2, '0')}</bdi>
              <div className="min-w-0">
                <h3 className="text-h4 text-ink">{title}</h3>
                <p className="mt-0.5 flex flex-wrap gap-x-1.5 text-caption text-ink-muted">
                  {current ? <span className="font-medium text-accent-ink">{t('player.currentSegment')}</span> : null}
                  <span>{t('details.segment.start')} <bdi>{formatClock(segment.startMs)}</bdi></span>
                  <span aria-hidden="true">·</span>
                  <span>{t('details.segment.duration')} <bdi>{formatClock(duration)}</bdi></span>
                </p>
                {coverage > 0 ? <progress value={coverage} max={duration} aria-label={`${t('details.segment.heard')}: ${title}`} className="mt-2 block h-1.5 w-full max-w-36 accent-accent" /> : null}
              </div>
              {playable ? (
                <div className="col-span-2 flex min-w-0 flex-wrap gap-1.5 lg:col-span-1 lg:col-start-3 lg:justify-end">
                  <Button variant="secondary" className="max-w-full px-2.5 whitespace-normal!" disabled={pending || quotaReached} aria-label={`${t('content.playSegment')}: ${title}`} onClick={() => void start({ startAtMs: segment.startMs, boundEndMs: segment.endMs })}><Play className="size-4!" aria-hidden="true" /><span className="min-w-0 [overflow-wrap:anywhere]">{t('details.segment.only')}</span></Button>
                  <Button variant="ghost" className="max-w-full px-2.5 whitespace-normal!" disabled={pending || quotaReached} aria-label={`${t('details.segment.continue')}: ${title}`} onClick={() => void start({ startAtMs: segment.startMs })}><span className="min-w-0 [overflow-wrap:anywhere]">{t('details.segment.fromHere')}</span></Button>
                </div>
              ) : <p className="col-start-2 text-caption text-ink-muted">{t(content.playbackRestricted ? 'details.restricted' : 'content.audioUnavailable')}</p>}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
