import { PageHeader } from '@/components/layout/PageHeader'
import { ExploreKnowledge } from '@/features/knowledge/ExploreKnowledge'
import { useT } from '@/hooks/useT'

/** Explore (APP-05): transcript search, topics across episodes, knowledge map and relations. */
export default function ExplorePage() {
  const t = useT()
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <PageHeader title={t('screen.APP-05.title')} description={t('screen.APP-05.purpose')} />
      <ExploreKnowledge />
    </div>
  )
}
