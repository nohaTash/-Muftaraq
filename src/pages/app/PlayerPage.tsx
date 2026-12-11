import { Link } from 'react-router'
import { ArrowLeft, ArrowRight, Headphones, RotateCcw, RotateCw } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { ButtonLink } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { ContentCover } from '@/features/content/ContentCover'
import { audioEngine } from '@/features/player/audioEngine'
import { PLAYBACK_RATES, formatClock, segmentAt } from '@/features/player/listeningMath'
import { BalanceMeter, PlayerStatusNote, SourceAttribution, useCurrentContent } from '@/features/player/PlayerBits'
import { PlayPauseButton } from '@/features/player/PlayPauseButton'
import { usePlayer } from '@/features/player/playerStore'
import { Timeline } from '@/features/player/Timeline'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import type { Content } from '@/types/media'
import { cn } from '@/utils/cn'

/**
 * Player (APP-03) — Phase 02 scope: Free Listening with the global audio engine.
 * Fork markers, decision panel, interactive mode and deferred exploration are Phase 03;
 * save/AI/voice are later phases — none are shown until they work.
 */
export default function PlayerPage() {
  const t = useT()
  const content = useCurrentContent()

  if (!content) {
    return (
      <StateView
        headingLevel="h1"
        icon={<Headphones />}
        title={t('player.empty.title')}
        body={t('player.empty.body')}
        action={<ButtonLink to={paths.app.home}>{t('nav.app.home')}</ButtonLink>}
      />
    )
  }
  return <LoadedPlayer content={content} />
}

function LoadedPlayer({ content }: { content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const rtl = usePreferences((s) => s.locale) === 'ar'
  const rate = usePlayer((s) => s.rate)
  const program = catalogRepository.getProgram(content.programId)
  const BackIcon = rtl ? ArrowRight : ArrowLeft

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
      <section aria-labelledby="player-title" className="mx-auto w-full max-w-md lg:max-w-none">
        <div className="mb-5 flex items-center gap-2">
          <Link
            to={paths.app.content(content.id)}
            className="pressable inline-flex size-11 items-center justify-center rounded-sm text-ink-muted hover:bg-elevated hover:text-ink"
            aria-label={t('common.back')}
          >
            <BackIcon className="size-5" aria-hidden="true" />
          </Link>
          <span className="text-small text-ink-muted">{t('player.nowPlaying')}</span>
        </div>

        <div className="lg:flex lg:items-end lg:gap-8">
          <ContentCover
            tone={program?.tone ?? 'blue'}
            seed={Number(content.id.slice(-1))}
            className="aspect-square w-full rounded-xl shadow-md lg:w-72 lg:shrink-0"
          />
          <div className="mt-6 min-w-0 lg:mt-0">
            <p className="text-small text-ink-muted">
              {program ? pick(program.title) : null} · {t(`content.type.${content.type}`)}
            </p>
            <h1 id="player-title" className="mt-1 text-h2 text-ink lg:text-h1 text-balance">
              {pick(content.title)}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-small font-medium text-accent-ink">
                {t('player.mode.free')}
              </span>
              <CurrentSegmentLabel content={content} />
            </div>
          </div>
        </div>

        <div className="mt-8">
          <Timeline segments={content.segments} />
        </div>

        <div className="mt-4 flex items-center justify-center gap-6">
          {/* Playback symbols don't mirror in RTL (spec ch.15). */}
          <IconButton label={t('player.skipBack')} icon={<RotateCcw aria-hidden="true" />} onClick={() => audioEngine.skip(-1)} className="size-12" />
          <PlayPauseButton size="lg" />
          <IconButton label={t('player.skipForward')} icon={<RotateCw aria-hidden="true" />} onClick={() => audioEngine.skip(1)} className="size-12" />
        </div>

        <PlayerStatusNote className="mt-5" />

        <div className="mt-6">
          <SegmentedControl<string>
            legend={t('player.speed')}
            value={String(rate)}
            onChange={(v) => audioEngine.setRate(Number(v))}
            // ⁦…⁩ isolates the label as LTR so "1.5×" doesn't flip to "×1.5" in Arabic
            options={PLAYBACK_RATES.map((r) => ({ value: String(r), label: `⁦${r}×⁩` }))}
          />
        </div>

        {content.audio ? <SourceAttribution license={content.audio.license} className="mt-6" /> : null}
      </section>

      <aside className="flex flex-col gap-6">
        <SegmentList content={content} />
        <div className="rounded-lg border border-line bg-surface p-4">
          <BalanceMeter />
        </div>
      </aside>
    </div>
  )
}

function CurrentSegmentLabel({ content }: { content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const positionMs = usePlayer((s) => s.positionMs)
  const segment = segmentAt(content.segments, positionMs)
  if (!segment) return null
  return (
    <span className="text-small text-ink-muted">
      <span className="sr-only">{t('player.currentSegment')}: </span>
      {segment.index + 1}. {pick(segment.title)}
    </span>
  )
}

/** Segments of the loaded content; the current one is highlighted, tap to jump. */
function SegmentList({ content }: { content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const positionMs = usePlayer((s) => s.positionMs)
  const current = segmentAt(content.segments, positionMs)
  if (content.segments.length === 0) return null
  return (
    <section aria-labelledby="segments-title">
      <h2 id="segments-title" className="mb-3 text-h4 text-ink">
        {t('content.segments')}
      </h2>
      <ol className="flex flex-col">
        {content.segments.map((s) => {
          const isCurrent = s.id === current?.id
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => audioEngine.seek(s.startMs)}
                aria-current={isCurrent ? 'true' : undefined}
                className={cn(
                  'pressable relative flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-start',
                  isCurrent ? 'bg-elevated text-ink' : 'text-ink-muted hover:bg-elevated hover:text-ink',
                )}
              >
                {isCurrent ? <span aria-hidden="true" className="brand-path absolute inset-y-2 start-0 w-[3px] rounded-full" /> : null}
                <span className="w-5 text-caption tabular-nums">{s.index + 1}</span>
                <span className={cn('min-w-0 flex-1 truncate text-body', isCurrent && 'font-medium')}>{pick(s.title)}</span>
                <span className="text-caption tabular-nums">{formatClock(s.startMs)}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
