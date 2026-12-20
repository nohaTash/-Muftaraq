import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router'
import { GitFork, Route } from 'lucide-react'
import { ContentCover } from '@/features/content/ContentCover'
import { formatClock } from '@/features/player/listeningMath'
import { audioEngine } from '@/features/player/audioEngine'
import { usePlayer } from '@/features/player/playerStore'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { knowledgeRepository } from '@/services/repositories/knowledgeRepository'
import { cn } from '@/utils/cn'
import { usePreferences } from '@/stores/preferencesStore'
import { useKnowledgeRevision } from '@/stores/knowledgeRevision'
import { Button } from '@/components/ui/Button'
import { canPlayContent } from '@/types/media'
import { buildJourneys, type PathJourney, type PathStop } from './personalPathData'

const SHOWN = 3

/**
 * "Your path": only the journeys the listener really took — episodes linked by the
 * "go deeper" forks they followed. Stored on this device only.
 */
export function PersonalPath({ detailed = false }: { detailed?: boolean }) {
  const t = useT()
  const id = useId()
  const revision = usePlayer((s) => s.progressRevision)
  const currentSession = usePlayer((s) => s.sessionId)
  const consent = usePreferences((s) => s.listeningHistory)
  const listening = usePlayer((s) => s.transport === 'playing')
  const knowledgeRevision = useKnowledgeRevision((s) => s.revision)
  const [snapshot, setSnapshot] = useState<{ consent: boolean; journeys: PathJourney[] }>()
  const journeys = snapshot?.consent === consent ? snapshot.journeys : undefined
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [all, setAll] = useState(false)

  useEffect(() => {
    let current = true
    void Promise.allSettled([audioEngine.listLearningSessions(), knowledgeRepository.listSaved()])
      .then(([sessions, saved]) => {
        if (!current) return
        setFailed(sessions.status === 'rejected' || saved.status === 'rejected')
        setSnapshot({ consent, journeys: sessions.status === 'fulfilled' ?
          buildJourneys(catalogRepository.getContent, sessions.value, saved.status === 'fulfilled' ? saved.value : []) : [] })
      })
    return () => { current = false }
  }, [revision, listening, consent, knowledgeRevision, attempt])

  const visible = journeys && !all ? journeys.slice(0, SHOWN) : journeys
  const dates = usePreferences((state) => state.locale)
  const dateFormat = new Intl.DateTimeFormat(dates, { dateStyle: 'medium' })

  return (
    <section aria-labelledby={id} data-testid="personal-path" className="border-t border-line pt-5">
      <h2 id={id} className="flex items-center gap-2 text-h2 text-ink"><Route className="size-5 text-accent-ink" aria-hidden="true" />{t('path.mine.title')}</h2>
      <p className="mt-1 max-w-[60ch] text-small text-ink-muted">{t('path.mine.body')}</p>

      {failed ? <div className="mt-3 flex flex-wrap items-center gap-2 text-small text-error-ink">
        <span role="status">{t('home.progressUnavailable')}</span><Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>{t('state.retry')}</Button>
      </div> : null}
      {!journeys && !failed ? <p role="status" className="mt-3 text-small text-ink-muted">{t('state.loading')}</p> : null}
      {journeys && !journeys.length && !failed ? <p className="mt-3 text-small text-ink-muted">{t('path.mine.empty')}</p> : null}

      {visible?.map((journey) => (
        <div key={journey.session.id} data-testid="path-journey" className={cn('mt-4 min-w-0', detailed && 'rounded-lg border border-line bg-surface p-3 sm:p-4')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link className="inline-flex min-h-11 items-center text-small font-medium text-accent-ink underline" to={paths.app.summary(journey.session.id)}>
              {t(journey.session.exploration ? 'path.mine.independent' : journey.session.id === currentSession ? 'path.mine.current' : 'path.mine.previous')}
            </Link>
            {detailed && Number.isFinite(Date.parse(journey.lastAt)) ? <time className="text-small text-ink-muted" dateTime={journey.lastAt}>
              {dateFormat.format(new Date(journey.lastAt))}</time> : null}
          </div>
          <ol className="mt-2">{journey.stops.map((stop, index) => <Stop key={stop.event.order} stop={stop} first={index === 0} last={index === journey.stops.length - 1} detailed={detailed} />)}</ol>
        </div>
      ))}
      {journeys && !all && journeys.length > SHOWN ? (
        <button type="button" onClick={() => setAll(true)} className="min-h-11 text-small text-accent-ink underline underline-offset-2">{t('path.mine.all')} ({journeys.length})</button>
      ) : null}
    </section>
  )
}

function Stop({ stop, first, last, detailed }: { stop: PathStop; first: boolean; last: boolean; detailed: boolean }) {
  const t = useT()
  const pick = useLocalized()
  const program = catalogRepository.getProgram(stop.content.programId)
  const total = stop.isPrimary ? stop.content.audio?.durationMs ?? 0 : stop.content.mediaAssets?.find((media) => media.id === stop.event.mediaId)?.durationMs ?? 0
  const pct = total > 0 ? Math.min(100, (stop.heardMs / total) * 100) : 0
  const via = stop.event.kind !== 'original' ? stop.event : undefined

  return (
    <li className="relative ps-10" data-testid="path-stop">
      {/* the path: brand gradient line from stop to stop, a ring on each stop */}
      {!last ? <span aria-hidden="true" className="absolute top-5 bottom-0 start-[0.9rem] w-0.5 rounded-full bg-gradient-to-b from-brand-violet to-brand-rose opacity-70" /> : null}
      {!first ? <span aria-hidden="true" className="absolute -top-1 h-6 start-[0.9rem] w-0.5 bg-gradient-to-b from-brand-rose to-brand-violet opacity-70" /> : null}
      <span aria-hidden="true" className={cn('absolute top-4 start-2 size-4 rounded-full border-[2.5px] bg-canvas', last ? 'border-brand-rose' : 'border-brand-violet')} />

      {via ? (
        <p className="mb-1.5 flex items-center gap-1.5 text-caption font-medium text-accent-ink">
          <GitFork className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{t(via.kind === 'return' ? 'branch.return' : 'branch.current')} · <bdi dir="ltr" className="tabular-nums">{formatClock(via.positionMs)}</bdi></span>
        </p>
      ) : null}

      <article className="mb-4 flex min-w-0 flex-wrap gap-3 rounded-md border border-line bg-surface p-3 sm:flex-nowrap sm:p-4">
        <ContentCover artworkId={stop.content.id} tone={program?.tone} className="size-12 shrink-0 rounded-sm" />
        <div className="min-w-0 flex-1">
          <Link to={paths.app.content(stop.content.id)} className="text-body font-medium text-ink [overflow-wrap:anywhere] hover:text-accent-ink">{pick(stop.content.title)}</Link>
          {program ? <p className="text-caption text-ink-muted">{pick(program.title)}</p> : null}
          {detailed && (!canPlayContent(stop.content) || stop.content.audio.rights === 'unconfirmed') ?
            <p className="text-small text-ink-muted">{t('k.source.unavailable')}</p> : null}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span aria-hidden="true" className="h-1 min-w-10 flex-1 overflow-hidden rounded-full bg-elevated"><span className="brand-path block h-full rounded-full" style={{ width: `${pct}%` }} /></span>
            <span className="text-caption text-ink-muted tabular-nums">
              {t('path.mine.heard').replace('{heard}', formatClock(stop.heardMs)).replace('{total}', formatClock(total))}
            </span>
          </div>
          {total > 0 ? <p className="mt-1 text-caption text-ink-muted">{t(stop.heardMs >= total ? 'path.mine.coverage.full' :
            stop.heardMs > 0 ? 'path.mine.coverage.partial' : 'path.mine.coverage.none')}</p> : null}
          {stop.sections.length ? (
            <div className="mt-2">
              <p className="text-caption text-ink-muted">{t('path.mine.sections')}</p>
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {stop.sections.slice(0, 3).map((section) => (
                  <li key={section.id} className="max-w-full break-words rounded-xs bg-elevated px-2 py-0.5 text-caption text-ink">{pick(section.title)}</li>
                ))}
                {stop.sections.length > 3 ? <li className="px-1 py-0.5 text-caption text-ink-muted">+{stop.sections.length - 3}</li> : null}
              </ul>
            </div>
          ) : null}
          {stop.saved ? <p className="mt-2 text-caption text-accent-ink">{t('path.mine.saved').replace('{n}', String(stop.saved))}</p> : null}
        </div>
      </article>
    </li>
  )
}
