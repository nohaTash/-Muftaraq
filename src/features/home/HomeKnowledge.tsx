import { ArrowUpRight, GitFork, Route, Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/Button'
import { ContentCover } from '@/features/content/ContentCover'
import { formatClock } from '@/features/player/listeningMath'
import { formatMinutes, useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import type { Bilingual, Content } from '@/types/media'

/** Cards accept projections of future modules. They do not create or store product records. */
interface JourneyPreview {
  id: string
  to: string
  title: Bilingual
  topic: Bilingual
  description: Bilingual
  durationMs: number
  stationCount?: number
}

interface DeferredPreview {
  id: string
  content: Content
  title: Bilingual
  context: Bilingual
  options: readonly { id: string; to: string; title: Bilingual; durationMs?: number; positionMs?: number }[]
}

interface KnowledgePreview {
  id: string
  kind: 'concept' | 'idea' | 'quote' | 'topic'
  origin: 'original' | 'extracted' | 'ai' | 'personal'
  title: Bilingual
  source: { title: Bilingual; url: string }
  related?: readonly { id: string; title: Bilingual; to: string }[]
}

const durations = [5, 10, 15, 30, 60] as const
const questions = ['home.ai.question.learning', 'home.ai.question.memory', 'home.ai.question.work'] as const satisfies readonly TranslationKey[]

export function KnowledgeJourneys({ journeys = [], builderPath }: { journeys?: readonly JourneyPreview[]; builderPath?: string }) {
  const t = useT()
  const locale = usePreferences((s) => s.locale)
  return (
    <section aria-labelledby="home-journeys-title" className="overflow-hidden rounded-lg bg-elevated">
      <div className="grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex flex-col justify-center p-5 sm:p-7 lg:p-8">
          <Route className="mb-3 size-5 text-accent-ink" aria-hidden="true" />
          <h2 id="home-journeys-title" className="text-h2 text-ink">{t('home.journeys')}</h2>
          <p className="mt-2 max-w-[44ch] text-body text-ink-muted">{t('home.journeysHint')}</p>
          <ul className="mt-4 flex flex-wrap gap-2" aria-label={t('home.journeyDurations')}>
            {durations.map((minutes) => {
              const label = formatMinutes(minutes * 60_000, locale)
              return (
                <li key={minutes}>
                  {builderPath ? (
                    <ButtonLink variant="secondary" className="rounded-full" to={{ pathname: builderPath, search: `?duration=${minutes}` }}>{label}</ButtonLink>
                  ) : <span className="inline-flex rounded-full border border-line bg-surface px-2.5 py-1 text-caption text-ink-muted">{label}</span>}
                </li>
              )
            })}
          </ul>
          {!builderPath ? <p className="mt-3 text-caption text-ink-muted">{t('home.journeysUnavailable')}</p> : null}
        </div>
        <ContentCover artworkId="journeys" tone="blue" className="aspect-[3/1] md:aspect-auto md:min-h-56" />
      </div>
      {journeys.length ? <div className="grid gap-4 p-4 md:grid-cols-2">{journeys.map((journey) => <JourneyCard key={journey.id} journey={journey} />)}</div> : null}
    </section>
  )
}

function JourneyCard({ journey }: { journey: JourneyPreview }) {
  const t = useT()
  const pick = useLocalized()
  const locale = usePreferences((s) => s.locale)
  return (
    <article className="relative grid grid-cols-[5rem_minmax(0,1fr)] items-start gap-4 rounded-md bg-surface p-3">
      <ContentCover artworkId={journey.id} className="aspect-square rounded-sm" />
      <div>
        <p className="text-caption text-accent-ink">{pick(journey.topic)}</p>
        <h3 className="mt-1 text-h4 text-ink"><Link to={journey.to} className="after:absolute after:inset-0 hover:underline">{pick(journey.title)}</Link></h3>
        <p className="mt-1 text-small text-ink-muted">{pick(journey.description)}</p>
        <p className="mt-2 text-caption text-ink-muted">
          {formatMinutes(journey.durationMs, locale)}
          {journey.stationCount !== undefined ? ` · ${t('home.journeyStations')} ${new Intl.NumberFormat(locale).format(journey.stationCount)}` : null}
        </p>
      </div>
    </article>
  )
}

type DeferredProps = { items?: readonly DeferredPreview[]; onDismiss?: (id: string) => void }

export function DeferredExploration({ items = [], onDismiss }: DeferredProps) {
  const t = useT()
  const unique = [...new Map(items.map((item) => [item.id, item])).values()]
  return (
    <section aria-labelledby="home-deferred-title" className="border-t border-line pt-4">
      <GitFork className="mb-2 size-5 text-accent-ink" aria-hidden="true" />
      <h2 id="home-deferred-title" className="text-h3 text-ink">{t('home.deferred')}</h2>
      {unique.length ? <div className="mt-3 space-y-3">{unique.map((item) => <DeferredExplorationCard key={item.id} item={item} onDismiss={onDismiss} />)}</div>
        : <p className="mt-2 text-small text-ink-muted">{t('home.deferredUnavailable')}</p>}
    </section>
  )
}

function DeferredExplorationCard({ item, onDismiss }: { item: DeferredPreview; onDismiss?: (id: string) => void }) {
  const t = useT()
  const pick = useLocalized()
  return (
    <article className="rounded-md border border-line bg-surface p-4">
      <Link to={paths.app.content(item.content.id)} className="text-caption text-accent-ink underline">{pick(item.content.title)}</Link>
      <h3 className="mt-1 text-h4 text-ink">{pick(item.title)}</h3>
      <p className="mt-1 text-small text-ink-muted">{pick(item.context)}</p>
      <ul className="mt-2 divide-y divide-line">
        {item.options.map((option) => (
          <li key={option.id} className="py-1.5">
            <Link to={option.to} className="inline-flex min-h-11 items-center gap-2 text-body text-accent-ink underline">
              {pick(option.title)} {option.durationMs !== undefined ? <bdi>{formatClock(option.durationMs)}</bdi> : null}
            </Link>
            {option.positionMs !== undefined && option.durationMs ? <progress aria-label={`${t('home.progress')}: ${pick(option.title)}`} value={option.positionMs} max={option.durationMs} className="block h-1.5 w-full accent-accent" /> : null}
          </li>
        ))}
      </ul>
      {onDismiss ? <Button variant="ghost" onClick={() => onDismiss(item.id)}>{t('home.dismissDeferred')}</Button> : null}
    </article>
  )
}

export function ExploreKnowledge({ items = [] }: { items?: readonly KnowledgePreview[] }) {
  const t = useT()
  return (
    <section aria-labelledby="home-knowledge-title" className="border-t border-line pt-4">
      <h2 id="home-knowledge-title" className="text-h3 text-ink">{t('home.knowledge')}</h2>
      {items.length ? <div className="mt-3 space-y-3">{items.map((item) => <ConceptCard key={item.id} item={item} />)}</div>
        : <p className="mt-2 text-small text-ink-muted">{t('home.knowledgeUnavailable')}</p>}
      <ButtonLink variant="ghost" to={paths.app.explore} className="mt-2 px-0 text-accent-ink">{t('home.openExplore')}<ArrowUpRight aria-hidden="true" /></ButtonLink>
    </section>
  )
}

function ConceptCard({ item }: { item: KnowledgePreview }) {
  const t = useT()
  const pick = useLocalized()
  return (
    <article className="rounded-md border border-line p-4">
      <p className="text-caption text-ink-muted">{t(`home.knowledge.kind.${item.kind}`)} · {t(`home.knowledge.origin.${item.origin}`)}</p>
      <h3 className="mt-1 text-h4 text-ink">{pick(item.title)}</h3>
      <a href={item.source.url} className="mt-2 inline-flex min-h-11 items-center text-small text-accent-ink underline">{pick(item.source.title)}</a>
      {item.related?.length ? (
        <ul className="flex flex-wrap gap-x-3">
          {item.related.map((item) => <li key={item.id}><Link to={item.to} className="inline-flex min-h-11 items-center text-small text-accent-ink underline">{pick(item.title)}</Link></li>)}
        </ul>
      ) : null}
    </article>
  )
}

export function AssistantEntry() {
  const t = useT()
  return (
    <section aria-labelledby="home-ai-title" className="rounded-lg border border-line bg-surface p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="home-ai-title" className="flex items-center gap-2 text-h3 text-ink"><Sparkles className="size-5 text-ai-ink" aria-hidden="true" />{t('screen.APP-06.title')}</h2>
          <p className="mt-2 text-small text-ink-muted">{t('home.ai.hint')}</p>
        </div>
        <ButtonLink to={paths.app.ai} variant="secondary" className="rounded-full">{t('home.ai.open')}<ArrowUpRight className="rtl:-scale-x-100" aria-hidden="true" /></ButtonLink>
      </div>
      <ul className="mt-4 flex flex-wrap gap-2">
        {questions.map((question) => (
          <li key={question}>
            <Link className="pressable inline-flex min-h-11 items-center rounded-full bg-ai-soft px-3 py-2 text-small text-ai-ink hover:underline" to={{ pathname: paths.app.ai, search: new URLSearchParams({ draft: t(question) }).toString() }}>
              {t(question)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
