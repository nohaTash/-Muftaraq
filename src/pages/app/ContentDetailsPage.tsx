import { useEffect, type RefObject } from 'react'
import { useLocation, useOutletContext, useParams } from 'react-router'
import { SearchX } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { ButtonLink } from '@/components/ui/Button'
import { getBranchGraph } from '@/features/branching/branchingEngine'
import { DeferredExploration } from '@/features/branching/DeferredExploration'
import { ContentContext, ContentDetailsHero } from '@/features/content-details/ContentDetailsHero'
import { ContentDetailsTabs } from '@/features/content-details/ContentDetailsTabs'
import { ContentAssistantEntry, ContentOverview, ContentRelated } from '@/features/content-details/ContentEditorialPanels'
import { ContentKnowledge } from '@/features/content-details/ContentKnowledge'
import { ContentPlaybackActions, ContentSegments } from '@/features/content-details/ContentListening'
import { useDetailsPlayback } from '@/features/content-details/useDetailsPlayback'
import { useLocalized } from '@/hooks/useLocalized'
import { useOnline } from '@/hooks/useOnline'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { Content } from '@/types/media'

export default function ContentDetailsPage() {
  const t = useT()
  const { contentId } = useParams()
  const content = catalogRepository.getContent(contentId)
  const homeReturn = useOutletContext<RefObject<string> | undefined>()
  const { state } = useLocation()
  const returnTo = typeof state?.homeReturn === 'string' && /^\/app\/home(?:[?#]|$)/.test(state.homeReturn)
    ? state.homeReturn : homeReturn?.current ?? paths.app.home

  if (!content) {
    return <StateView headingLevel="h1" icon={<SearchX />} title={t('content.notFound.title')} body={t('content.notFound.body')} action={<ButtonLink to={returnTo}>{t('nav.app.home')}</ButtonLink>} />
  }

  return <ContentDetails key={`${content.id}:${content.versionId}`} content={content} returnTo={returnTo} />
}

function ContentDetails({ content, returnTo }: { content: Content; returnTo: string }) {
  const t = useT()
  const pick = useLocalized()
  const online = useOnline()
  const playback = useDetailsPlayback(content)
  const program = catalogRepository.getProgram(content.programId)
  const categories = program?.categoryIds.flatMap((id) => {
    const category = catalogRepository.getCategory(id)
    return category ? [category] : []
  }) ?? []

  useEffect(() => {
    document.scrollingElement?.scrollTo?.({ top: 0, behavior: 'instant' })
  }, [])

  return (
    <article className="flex min-w-0 flex-col gap-5 pb-5 sm:gap-7">
      <ContentContext content={content} returnTo={returnTo} />
      {!online ? <p role="status" className="rounded-sm border border-line bg-surface p-3 text-small text-ink-muted">{t('details.offline')}</p> : null}
      <ContentDetailsHero content={content} program={program}>
        <ContentPlaybackActions content={content} playback={playback} />
      </ContentDetailsHero>
      {content.text ? (
        <section aria-labelledby="details-full-text" className="max-w-[65ch]">
          <h2 id="details-full-text" tabIndex={-1} className="scroll-mt-20 text-h2 text-ink">{t('details.fullText')}</h2>
          <p className="mt-2 text-body-lg whitespace-pre-wrap text-ink-muted">{pick(content.text)}</p>
        </section>
      ) : null}
      <ContentDetailsTabs
        overview={<ContentOverview content={content} segments={content.segments.length ? <ContentSegments content={content} playback={playback} /> : null} />}
        knowledge={<ContentKnowledge content={content} categories={categories} />}
        related={<ContentRelated content={content} />}
      />
      {getBranchGraph(content) || content.deepDives?.length ? <DeferredExploration contentId={content.id} /> : null}
      <ContentAssistantEntry content={content} />
    </article>
  )
}
