import { PageHeader } from '@/components/layout/PageHeader'
import { MyKnowledge } from '@/features/knowledge/MyKnowledge'
import { useT } from '@/hooks/useT'
import { DeferredExploration } from '@/features/branching/DeferredExploration'
import { PersonalPath } from '@/features/home/PersonalPath'

/** My Knowledge (APP-07): saved quotes and ideas, notes, links between them, resurfacing. */
export default function KnowledgePage() {
  const t = useT()
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <PageHeader title={t('screen.APP-07.title')} description={t('screen.APP-07.purpose')} />
      <MyKnowledge />
      <DeferredExploration />
      <PersonalPath />
    </div>
  )
}
