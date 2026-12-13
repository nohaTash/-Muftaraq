import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { CircleCheck, Play, RotateCcw, SearchX } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { Button, ButtonLink } from '@/components/ui/Button'
import { ContentCover } from '@/features/content/ContentCover'
import { useProgress } from '@/features/content/useProgress'
import { audioEngine } from '@/features/player/audioEngine'
import { formatClock } from '@/features/player/listeningMath'
import { SourceAttribution } from '@/features/player/PlayerBits'
import { formatMinutes, useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import type { Content } from '@/types/media'

/**
 * Content Details (APP-02) — Phase 02 scope: identity, metadata, play/resume/replay,
 * description, bounded segment playback. No autoplay. Features that don't exist yet
 * (branch preview, journey, AI, save/share, sources) are hidden, per spec.
 */
export default function ContentDetailsPage() {
  const t = useT()
  const { contentId } = useParams()
  const content = catalogRepository.getContent(contentId)
  if (!content) {
    return (
      <StateView
        headingLevel="h1"
        icon={<SearchX />}
        title={t('content.notFound.title')}
        body={t('content.notFound.body')}
        action={<ButtonLink to={paths.app.home}>{t('nav.app.home')}</ButtonLink>}
      />
    )
  }
  return <Details content={content} />
}

function Details({ content }: { content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const locale = usePreferences((s) => s.locale)
  const navigate = useNavigate()
  const progress = useProgress(content.id)
  const [playFailed, setPlayFailed] = useState(false)
  const program = catalogRepository.getProgram(content.programId)
  const playable = content.audio !== null
  const canResume = progress && !progress.completed && progress.positionMs > 0

  const start = async (options?: Parameters<typeof audioEngine.start>[1]) => {
    setPlayFailed(false)
    try {
      await audioEngine.start(content, options)
      navigate(paths.app.player)
    } catch {
      setPlayFailed(true)
    }
  }

  return (
    <article className="flex flex-col gap-10">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end">
        <ContentCover
          tone={program?.tone ?? 'blue'}
          artworkId={content.id}
          className="aspect-square w-40 shrink-0 rounded-xl shadow-md sm:w-52"
        />
        <div className="min-w-0">
          <p className="text-small text-ink-muted">
            {program ? pick(program.title) : null} · {t(`content.type.${content.type}`)}
          </p>
          <h1 className="mt-1 text-h2 text-ink sm:text-h1 text-balance">{pick(content.title)}</h1>
          <p className="mt-2 flex flex-wrap gap-x-3 text-small text-ink-muted">
            {content.audio ? <span>{formatMinutes(content.audio.durationMs, locale)}</span> : null}
            <span>{content.origin === 'real' ? t('content.real') : t('content.fictional')}</span>
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {playable ? (
              canResume ? (
                <>
                  <Button onClick={() => start()}>
                    <Play aria-hidden="true" fill="currentColor" />
                    {t('content.resume')} {formatClock(progress.positionMs)}
                  </Button>
                  <Button variant="secondary" onClick={() => start({ fromStart: true })}>
                    <RotateCcw aria-hidden="true" />
                    {t('content.fromStart')}
                  </Button>
                </>
              ) : (
                <Button onClick={() => start({ fromStart: progress?.completed ?? false })}>
                  <Play aria-hidden="true" fill="currentColor" />
                  {t('content.play')}
                </Button>
              )
            ) : (
              <Button disabled aria-describedby="audio-unavailable">
                <Play aria-hidden="true" />
                {t('content.play')}
              </Button>
            )}
            {progress?.completed ? (
              <span className="inline-flex items-center gap-1.5 text-small text-success-ink">
                <CircleCheck className="size-4" aria-hidden="true" />
                {t('content.completed')}
              </span>
            ) : null}
          </div>
          {playFailed ? <p role="alert" className="mt-2 text-small text-error-ink">{t('home.playUnavailable')}</p> : null}
        </div>
      </header>

      {!playable ? (
        <div id="audio-unavailable" className="rounded-md border border-line bg-surface p-4">
          <p className="text-body font-medium text-ink">{t('content.audioUnavailable')}</p>
          <p className="mt-1 text-small text-ink-muted">{t('content.audioUnavailable.body')}</p>
        </div>
      ) : null}

      <section aria-labelledby="about-title" className="max-w-[65ch]">
        <h2 id="about-title" className="text-h4 text-ink">
          {t('content.about')}
        </h2>
        <p className="mt-2 text-body-lg text-ink-muted">{pick(content.description)}</p>
      </section>

      {content.segments.length > 0 ? (
        <section aria-labelledby="segments-title">
          <h2 id="segments-title" className="text-h4 text-ink">
            {t('content.segments')}
          </h2>
          <p className="mt-1 text-small text-ink-muted">{t('content.segmentsNeutral')}</p>
          <ol className="mt-3 divide-y divide-line border-y border-line">
            {content.segments.map((s) => (
              <li key={s.id} className="flex items-center gap-4 py-3">
                <span className="w-6 text-small text-ink-muted tabular-nums">{s.index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body text-ink">{pick(s.title)}</span>
                  <span className="block text-caption text-ink-muted tabular-nums">
                    {formatClock(s.startMs)} – {formatClock(s.endMs)}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`${t('content.playSegment')}: ${pick(s.title)}`}
                  onClick={() => start({ startAtMs: s.startMs, boundEndMs: s.endMs })}
                >
                  <Play aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {content.audio ? <SourceAttribution license={content.audio.license} className="max-w-2xl" /> : null}
    </article>
  )
}
