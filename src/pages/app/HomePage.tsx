import { useLayoutEffect, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { HomeDiscovery } from '@/features/home/HomeDiscovery'
import { ContinueListening, EditorialShelf, HomeIntro, ProgramIndex } from '@/features/home/HomeEditorial'
import { PersonalPath } from '@/features/home/PersonalPath'
import { AssistantEntry, ExploreKnowledge } from '@/features/home/HomeKnowledge'
import { DeferredExploration } from '@/features/branching/DeferredExploration'
import { recentlyPublished } from '@/features/home/homeCatalog'
import { useT } from '@/hooks/useT'
import { useOnline } from '@/hooks/useOnline'
import { catalogRepository, normalizeCatalogQuery } from '@/services/repositories/catalogRepository'
import { canPlayContent, type Content, type Program } from '@/types/media'

const editorialIds = ['EP-001', 'EP-003', 'EP-005']

export default function HomePage() {
  const t = useT()
  const [parameters, setParameters] = useSearchParams()
  const nextParameters = useRef(parameters)
  useLayoutEffect(() => { nextParameters.current = parameters }, [parameters])
  const online = useOnline()
  const query = parameters.get('q') ?? ''
  const categoryId = catalogRepository.getCategory(parameters.get('category') ?? '')?.id ?? null
  const filtering = Boolean(normalizeCatalogQuery(query) || categoryId)
  // Newest on the platform first, everywhere on Home: programs by their latest episode, episodes by date.
  const added = (content: Content) => Date.parse(content.platformPublishedAt ?? '') || 0
  const contents = catalogRepository.listContents().toSorted((a, b) => added(b) - added(a))
  const latest = (program: Program) => Math.max(0, ...contents.filter((content) => content.programId === program.id).map(added))
  const programs = catalogRepository.listPrograms().toSorted((a, b) => latest(b) - latest(a))
  const picks = editorialIds.flatMap((id) => {
    const content = catalogRepository.getContent(id)
    return content ? [content] : []
  })
  const recent = recentlyPublished(contents).filter(canPlayContent)

  const update = (key: 'q' | 'category', value: string) => {
    const next = new URLSearchParams(nextParameters.current)
    if (value) next.set(key, value)
    else next.delete(key)
    nextParameters.current = next
    setParameters(next, { replace: true, preventScrollReset: true, flushSync: true })
  }

  return (
    <div className="flex min-w-0 flex-col gap-7 pb-5 lg:gap-9">
      <HomeIntro />
      {!online ? <p role="status" className="rounded-sm border border-line bg-surface p-3 text-small text-ink-muted">{t('home.offline')}</p> : null}
      <HomeDiscovery
        query={query}
        categoryId={categoryId}
        categories={catalogRepository.listCategories()}
        results={filtering ? catalogRepository.searchContents(query, categoryId) : null}
        onQueryChange={(value) => update('q', value)}
        onCategoryChange={(id) => update('category', id ?? '')}
      />
      {filtering ? null : (
        <>
          {/* 1. Just added: every newly published episode, newest first. */}
          {recent.length ? <EditorialShelf id="home-recent-title" title={t('home.recent')} contents={recent} /> : (
            <details className="border-y border-line py-1">
              <summary className="min-h-11 cursor-pointer py-2.5 text-body font-medium text-ink">{t('home.recent')}</summary>
              <p className="pb-3 text-small text-ink-muted">{t('home.recentUnavailable')}</p>
            </details>
          )}
          {/* 2. Where you are: continue, your own path between episodes, what you kept for later. */}
          <ContinueListening />
          <PersonalPath />
          <div className="grid gap-6 md:grid-cols-2 md:gap-8">
            <DeferredExploration />
            <ExploreKnowledge />
          </div>
          {/* 3. Everything else: programs (newest first), editorial picks, assistant. */}
          <ProgramIndex programs={programs} contents={contents} />
          <EditorialShelf id="home-editorial-title" title={t('home.editorial')} contents={picks} />
          <AssistantEntry />
        </>
      )}
    </div>
  )
}
