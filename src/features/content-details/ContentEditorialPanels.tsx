import type { ReactNode } from 'react'
import { ArrowUpRight, Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import { ContentCard } from '@/features/content/ContentCard'
import { JourneyCard, type JourneyPreview } from '@/features/content/JourneyCard'
import { SourceAttribution } from '@/features/player/PlayerBits'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import type { Bilingual, Content } from '@/types/media'
import { assistantDraftTarget, relatedContent } from './detailsData'

export function ContentOverview({ content, segments }: { content: Content; segments?: ReactNode }) {
  const t = useT()
  const pick = useLocalized()
  return (
    <section aria-labelledby="details-overview" className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8">
      <div className="min-w-0">
        <h2 id="details-overview" className="text-h2 text-ink">{t('content.about')}</h2>
        <p className="mt-2 max-w-[60ch] text-body-lg text-ink-muted">{pick(content.description)}</p>
        {content.subject ? <p className="mt-3 text-body text-ink"><strong>{t('details.subject')}</strong> {pick(content.subject)}</p> : null}
        {content.overview ? (
          <div className="mt-5 border-s-2 border-line ps-4">
            <h3 className="text-h4 text-ink">{t(content.overview.origin === 'editorial' ? 'details.editorialOverview' : 'details.aiOverview')}</h3>
            <p className="mt-2 text-body-lg text-ink-muted">{pick(content.overview.text)}</p>
          </div>
        ) : null}
      </div>
      {content.audio ? <SourceAttribution license={content.audio.license} className="lg:col-start-2 lg:row-span-2 lg:row-start-1" /> : null}
      {segments ? <div className="min-w-0 lg:col-start-1 lg:row-start-2">{segments}</div> : null}
    </section>
  )
}

export function ContentRelated({ content, journeys = [] }: { content: Content; journeys?: readonly { journey: JourneyPreview; relationship: Bilingual }[] }) {
  const t = useT()
  const related = relatedContent(content)
  return (
    <div className="flex flex-col gap-7">
      <section aria-labelledby="content-related-title">
        <h2 id="content-related-title" className="text-h2 text-ink">{t('details.tab.related')}</h2>
        {related.length ? (
          <ul className="-mx-4 mt-4 grid snap-x auto-cols-[minmax(0,76%)] grid-flow-col gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:auto-cols-[minmax(0,42%)] sm:px-6 md:mx-0 md:grid-flow-row md:grid-cols-3 md:px-0 lg:gap-5">
            {related.map((item) => (
              <li key={item.content.id} className="min-w-0 snap-start">
                <p className="mb-2 border-s-2 border-accent ps-2 text-caption font-semibold text-accent-ink">{t(`details.related.${item.reason}`)}</p>
                <ContentCard content={item.content} />
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-small text-ink-muted">{t('details.related.empty')}</p>}
      </section>
      <section aria-labelledby="related-journeys" className="border-t border-line pt-4">
        <h2 id="related-journeys" className="text-h3 text-ink">{t('details.journeys')}</h2>
        {journeys.length ? <div className="mt-3 grid gap-4 md:grid-cols-2">{journeys.map(({ journey, relationship }) => <JourneyCard key={journey.id} journey={journey} relationship={relationship} />)}</div>
          : <p className="mt-2 text-small text-ink-muted">{t('details.journeysUnavailable')}</p>}
      </section>
    </div>
  )
}

export function ContentAssistantEntry({ content }: { content: Content }) {
  const t = useT()
  const pick = useLocalized()
  if (content.playbackRestricted) return null
  const questions = [t('details.ai.question.context'), t('details.ai.question.topics')]
    .map((question) => question.replace('{title}', () => pick(content.title)))
  return (
    <section aria-labelledby="details-assistant" className="rounded-lg border border-line bg-surface p-5 sm:p-6">
      <h2 id="details-assistant" className="flex items-center gap-2 text-h3 text-ink"><Sparkles className="size-5 text-ai-ink" aria-hidden="true" />{t('screen.APP-06.title')}</h2>
      <p className="mt-2 text-small text-ink-muted">{t('details.ai.hint')}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {questions.map((question) => <li key={question} className="min-w-0">
          <Link to={assistantDraftTarget(content, question)} className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-ai-soft px-3 py-2 text-small text-ai-ink hover:underline">
            <span className="min-w-0 [overflow-wrap:anywhere]">{question}</span><ArrowUpRight className="size-4 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
          </Link>
        </li>)}
      </ul>
    </section>
  )
}
