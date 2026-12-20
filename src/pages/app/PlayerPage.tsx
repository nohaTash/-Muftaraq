import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, ArrowRight, Headphones, ListOrdered, Maximize, RotateCcw, RotateCw } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { ButtonLink } from '@/components/ui/Button'
import { CollapsiblePanel } from '@/components/ui/CollapsiblePanel'
import { IconButton } from '@/components/ui/IconButton'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { activeClip, getBranchGraph, resolveClipSource } from '@/features/branching/branchingEngine'
import { DeferredExploration } from '@/features/branching/DeferredExploration'
import { ContentCover } from '@/features/content/ContentCover'
import { PlayerKnowledge } from '@/features/knowledge/PlayerKnowledge'
import { TranscriptPanel } from '@/features/knowledge/TranscriptPanel'
import { NoteComposer } from '@/features/knowledge/NoteComposer'
import { audioEngine } from '@/features/player/audioEngine'
import { formatClock, PLAYBACK_RATES, segmentAt } from '@/features/player/listeningMath'
import { BalanceChip, PlayerStatusNote, SourceDetails, useCurrentContent } from '@/features/player/PlayerBits'
import { CurrentPath, InteractiveDecision, PlayerModeSelector } from '@/features/player/PlayerBranching'
import { PlayerContext, SegmentList } from '@/features/player/PlayerContext'
import { PlayPauseButton } from '@/features/player/PlayPauseButton'
import { usePlayer } from '@/features/player/playerStore'
import { Timeline } from '@/features/player/Timeline'
import { VideoRightsNote, VideoSurface } from '@/features/player/VideoSurface'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { paths } from '@/routes/paths'
import type { BranchClip, BranchGraph } from '@/types/branching'
import { usePreferences } from '@/stores/preferencesStore'
import type { Content } from '@/types/media'
import { cn } from '@/utils/cn'

export default function PlayerPage() {
  const t = useT()
  const content = useCurrentContent()
  if (!content) {
    return <StateView headingLevel="h1" icon={<Headphones />} title={t('player.empty.title')}
      body={t('player.empty.body')} action={<ButtonLink to={paths.app.home}>{t('nav.app.home')}</ButtonLink>} />
  }
  return <LoadedPlayer key={content.versionId} content={content} />
}

function LoadedPlayer({ content }: { content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const rtl = usePreferences((s) => s.locale) === 'ar'
  const rate = usePlayer((s) => s.rate)
  const branch = usePlayer((s) => s.branch)
  const sessionId = usePlayer((s) => s.sessionId)
  const program = catalogRepository.getProgram(content.programId)
  const BackIcon = rtl ? ArrowRight : ArrowLeft
  const graph = getBranchGraph(content)
  const current = activeClip(graph, branch.active)
  const source = current ? resolveClipSource(content, current.clip) : undefined
  const playing = source ? { ...source.content, audio: source.media } : content
  const video = Boolean(playing.audio?.video)
  const sameTranscriptAsset = !source || source.content.audio?.id === source.media.id
  const locked = Boolean(branch.pending || branch.pathCompleted)

  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] lg:gap-10">
      <section aria-labelledby="player-title" className="mx-auto w-full min-w-0 max-w-xl lg:max-w-none">
        <header className="mb-4 flex flex-wrap items-center gap-2 border-b border-line pb-2">
          <Link to={paths.app.content(content.id)} aria-label={t('common.back')} className="pressable inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-accent-ink hover:bg-elevated">
            <BackIcon className="size-5" aria-hidden="true" />
          </Link>
          <p className="min-w-0 text-small text-ink-muted">{t('player.nowPlaying')}{program ? <> · {pick(program.title)}</> : null}</p>
          {graph ? <a href="#player-path" className="ms-auto inline-flex min-h-11 items-center text-small text-accent-ink underline">{t('branch.path')}</a> : null}
        </header>

        <div className={video ? 'min-w-0' : 'grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center sm:gap-6'}>
          {video ? null : <ContentCover tone={program?.tone} artworkId={playing.id} priority className="aspect-[5/4] w-full rounded-xl" />}
          <div className="min-w-0">
            <div className="flex flex-wrap-reverse items-start justify-between gap-x-3 gap-y-2">
              <div className="min-w-0">
                <p className="text-small font-medium text-accent-ink">{t(`content.type.${content.type}`)}</p>
                <h1 id="player-title" className="mt-1 text-h1 text-balance text-ink [overflow-wrap:anywhere]">{pick(content.title)}</h1>
              </div>
              {/* Daily balance: small, at the inline end (left in Arabic), opposite the title. */}
              <BalanceChip className="mt-1" />
            </div>
            {content.creator ? <p className="mt-2 text-small text-ink-muted">{pick(content.creator)}</p> : null}
            {current ? <p className="mt-2 text-small text-accent-ink">{t('player.nowPlaying')} · {pick(playing.title)}</p> : null}
            <div className="mt-3"><PlayerModeSelector graph={graph} /></div>
          </div>
        </div>

        {/* Video episodes: title above, then the picture, notes and transcript. */}
        {video ? <div className="mt-4 space-y-4"><div><VideoSurface content={playing} /><VideoTransport content={playing} locked={locked} graph={graph} clip={current?.clip} /></div>
          {!current ? <VideoSections content={content} /> : null}<VideoRightsNote content={playing} /></div> : null}
        <div className="mt-5 space-y-4"><SourceDetails content={playing} />
          {sameTranscriptAsset ? <>
            <NoteComposer key={`note:${playing.versionId}`} content={playing} branchMedia={Boolean(current)} />
            <TranscriptPanel key={`transcript:${playing.versionId}`} content={playing} branchMedia={Boolean(current)} />
          </> : null}
        </div>

        <div className="mt-5"><InteractiveDecision graph={graph} content={content} /></div>

        {/* Video episodes have their own transport right under the picture (VideoTransport). */}
        {video ? null : (
          <div className="mt-5 border-y border-line py-3">
            <Timeline key={current?.clip.id ?? 'original'} segments={content.segments} graph={graph} clip={current?.clip} />
            <div className="mt-2 flex flex-wrap items-center justify-center gap-4 sm:gap-6">
              <IconButton label={t('player.skipBack')} icon={<RotateCcw aria-hidden="true" />} disabled={locked} onClick={() => audioEngine.skip(-1)} className="size-12" />
              <PlayPauseButton size="lg" />
              <IconButton label={t('player.skipForward')} icon={<RotateCw aria-hidden="true" />} disabled={locked} onClick={() => audioEngine.skip(1)} className="size-12" />
            </div>

            <PlayerStatusNote className="mt-4" />
          </div>
        )}

        {video ? null : (
          <div className="mt-5">
          <SegmentedControl<string> legend={t('player.speed')} value={String(rate)} onChange={(value) => audioEngine.setRate(Number(value))}
            options={PLAYBACK_RATES.map((value) => ({ value: String(value), label: `⁦${value}×⁩` }))} />
        </div>
        )}
        {branch.unavailable && !branch.pathCompleted ? <ButtonLinkRecovery independent={Boolean(branch.active?.deferredId)} /> : null}
      </section>

      <aside className="flex min-w-0 flex-col gap-6">
        {/* In a branch, the listening context explains the side path; otherwise "This section" covers the moment. */}
        {current ? <PlayerContext content={content} current={current} /> : <PlayerKnowledge content={content} />}
        {graph ? <CurrentPath graph={graph} content={content} /> : null}
        {current && sessionId ? <Link className="text-small text-ai-ink underline" to={paths.app.summary(sessionId)}>{t('k.sum.open')}</Link> : null}
        {!current && !video ? <SegmentList content={content} /> : null}
        {graph || content.deepDives?.length ? <DeferredExploration contentId={content.id} /> : null}
      </aside>
    </div>
  )
}

/**
 * Video transport, directly under the picture: one progress bar (marked with the sections), then
 * play/skip, speed and full screen. Replaces the video's own controls.
 */
function ButtonLinkRecovery({ independent }: { independent: boolean }) {
  const t = useT()
  return <button type="button" className="mt-4 min-h-11 text-accent-ink underline" onClick={() => audioEngine.recoverOriginal()}>
    {t(independent ? 'branch.endExploration' : 'branch.recoverOriginal')}
  </button>
}

function VideoTransport({ content, locked, graph, clip }: { content: Content; locked: boolean; graph?: BranchGraph; clip?: BranchClip }) {
  const t = useT()
  const rate = usePlayer((s) => s.rate)
  const fullscreen = () => {
    const frame = audioEngine.videoElement()?.parentElement
    if (frame?.requestFullscreen) void frame.requestFullscreen().catch(() => {})
  }
  return (
    <div className="mt-3">
      {clip ? <Timeline key={clip.id} segments={content.segments} clip={clip} />
        : <SectionHint content={content}><Timeline segments={content.segments} graph={graph} /></SectionHint>}
      <div className="mt-3 flex items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-small text-ink-muted">
          <span className="sr-only sm:not-sr-only">{t('player.speed')}</span>
          <select value={String(rate)} onChange={(e) => audioEngine.setRate(Number(e.target.value))} aria-label={t('player.speed')}
            className="min-h-11 rounded-sm border border-line-strong bg-surface px-2 text-small text-ink tabular-nums">
            {PLAYBACK_RATES.map((value) => <option key={value} value={String(value)}>{`⁦${value}×⁩`}</option>)}
          </select>
        </label>
        <div className="flex items-center gap-3 sm:gap-5">
          <IconButton label={t('player.skipBack')} icon={<RotateCcw aria-hidden="true" />} disabled={locked} onClick={() => audioEngine.skip(-1)} className="size-11" />
          <PlayPauseButton size="lg" />
          <IconButton label={t('player.skipForward')} icon={<RotateCw aria-hidden="true" />} disabled={locked} onClick={() => audioEngine.skip(1)} className="size-11" />
        </div>
        <IconButton label={t('k.video.fullscreen')} icon={<Maximize aria-hidden="true" />} onClick={fullscreen} className="size-11" />
      </div>
      <PlayerStatusNote className="mt-3" />
    </div>
  )
}

/** The episode's sections under the video: press one to jump to that point. */
function VideoSections({ content }: { content: Content }) {
  const t = useT()
  if (content.segments.length < 2) return null
  return (
    <CollapsiblePanel storageKey="video-sections" icon={<ListOrdered aria-hidden="true" />} title={t('content.segments')}>
      <div className="max-h-[22rem] overflow-y-auto overscroll-contain p-2 sm:p-3 [&_h2]:sr-only"><SegmentList content={content} /></div>
    </CollapsiblePanel>
  )
}

/**
 * Says which section is playing ("Section 7 of 26 · title") under the bar; pointing at the bar
 * previews the section at that spot, like a hint.
 */
function SectionHint({ content, children }: { content: Content; children: React.ReactNode }) {
  const t = useT()
  const pick = useLocalized()
  const rtl = usePreferences((s) => s.locale) === 'ar'
  const current = usePlayer((s) => segmentAt(content.segments, s.originalMs))
  const [hoverMs, setHoverMs] = useState<number | null>(null)
  const durationMs = content.audio?.durationMs ?? 0
  const hovered = hoverMs === null ? undefined : segmentAt(content.segments, hoverMs)
  const shown = hovered ?? current
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const fraction = (rtl ? box.right - e.clientX : e.clientX - box.left) / Math.max(box.width, 1)
    setHoverMs(Math.min(durationMs - 1, Math.max(0, fraction * durationMs)))
  }
  return (
    <div>
      <div onPointerMove={onMove} onPointerLeave={() => setHoverMs(null)}>{children}</div>
      {shown && content.segments.length > 1 ? (
        <p data-testid="section-hint" className="mt-1 flex min-w-0 items-baseline gap-2 text-small">
          <span className="shrink-0 text-caption text-accent-ink">
            {t('k.section.of').replace('{n}', String(shown.index + 1)).replace('{total}', String(content.segments.length))}
          </span>
          <span className={cn('min-w-0 truncate font-medium', hovered ? 'text-accent-ink' : 'text-ink')}>{pick(shown.title)}</span>
          {hovered ? <bdi dir="ltr" className="ms-auto shrink-0 text-caption text-ink-muted tabular-nums">{formatClock(hovered.startMs)}</bdi> : null}
        </p>
      ) : null}
    </div>
  )
}
