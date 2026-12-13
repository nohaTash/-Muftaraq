import { useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router'
import { HomeDiscovery } from '@/features/home/HomeDiscovery'
import { ContinueListening, EditorialShelf, FeaturedContent, HomeIntro, ProgramIndex } from '@/features/home/HomeEditorial'
import { AssistantEntry, DeferredExploration, ExploreKnowledge, KnowledgeJourneys } from '@/features/home/HomeKnowledge'
import { recentlyPublished } from '@/features/home/homeCatalog'
import { useT } from '@/hooks/useT'
import { catalogRepository, normalizeCatalogQuery } from '@/services/repositories/catalogRepository'

const editorialIds = ['EP-001', 'EP-003', 'EP-005']

function subscribeToConnection(callback: () => void) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

export default function HomePage() {
  const t = useT()
  const [parameters, setParameters] = useSearchParams()
  const online = useSyncExternalStore(subscribeToConnection, () => navigator.onLine)
  const query = parameters.get('q') ?? ''
  const categoryId = catalogRepository.getCategory(parameters.get('category') ?? '')?.id ?? null
  const filtering = Boolean(normalizeCatalogQuery(query) || categoryId)
  const contents = catalogRepository.listContents()
  const programs = catalogRepository.listPrograms()
  const featured = contents.find((content) => content.audio) ?? contents[0]
  const picks = editorialIds.flatMap((id) => {
    const content = catalogRepository.getContent(id)
    return content && content.id !== featured?.id ? [content] : []
  })
  const recent = recentlyPublished(contents).slice(0, 3)

  const update = (key: 'q' | 'category', value: string) => {
    setParameters((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true, preventScrollReset: true })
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
          {featured ? <FeaturedContent content={featured} /> : null}
          <ContinueListening />
          <EditorialShelf id="home-editorial-title" title={t('home.editorial')} contents={picks} />
          <KnowledgeJourneys />
          <div className="grid gap-6 md:grid-cols-2 md:gap-8">
            <DeferredExploration />
            <ExploreKnowledge />
          </div>
          <ProgramIndex programs={programs} contents={contents} />
          {recent.length ? <EditorialShelf id="home-recent-title" title={t('home.recent')} contents={recent} /> : (
            <details className="border-y border-line py-1">
              <summary className="min-h-11 cursor-pointer py-2.5 text-body font-medium text-ink">{t('home.recent')}</summary>
              <p className="pb-3 text-small text-ink-muted">{t('home.recentUnavailable')}</p>
            </details>
          )}
          <AssistantEntry />
        </>
      )}
    </div>
  )
}
