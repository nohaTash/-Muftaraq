import { Link } from 'react-router'
import { Sparkles } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { NextIdea } from './PlayerKnowledge'
import { BrowseMap } from './BrowseMap'
import { WithKnowledgeIndex } from './components'

export function ExploreKnowledge() {
  const t = useT()
  return (
    <div className="flex min-w-0 flex-col gap-10">
      <div className="-mt-6 flex flex-wrap gap-x-6 text-small">
        <Link to={paths.app.ai} className="inline-flex min-h-11 items-center gap-1.5 text-accent-ink underline">
          <Sparkles className="size-4" aria-hidden="true" />{t('map.ask')}
        </Link>
        <Link to={paths.app.knowledgeTab('map')} className="inline-flex min-h-11 items-center text-accent-ink underline">
          {t('k.tab.map')}
        </Link>
      </div>
      <BrowseMap />
      <section aria-label={t('k.next.title')}><WithKnowledgeIndex>{(index) => <NextIdea index={index} />}</WithKnowledgeIndex></section>
    </div>
  )
}
