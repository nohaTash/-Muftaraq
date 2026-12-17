import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Sparkles } from 'lucide-react'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { knowledgeRepository } from '@/services/repositories/knowledgeRepository'
import type { KnowledgeIndex, RelationType } from '@/types/knowledge'
import { cn } from '@/utils/cn'
import { NextIdea } from './PlayerKnowledge'
import { BrowseMap } from './BrowseMap'
import { RelationCard, WithKnowledgeIndex } from './components'
import { KnowledgeMap } from './KnowledgeMap'
import { useKnowledgeRevision } from './useKnowledge'

type TypeFilter = 'all' | RelationType

/** Explore (APP-05): a map to browse — fields, episodes, their sections and forks — then measured relations.
 *  Searching and asking live in Muftaraq AI, so this page has no search box. */
export function ExploreKnowledge() {
  return <WithKnowledgeIndex>{(index) => <Explore index={index} />}</WithKnowledgeIndex>
}

function Explore({ index }: { index: KnowledgeIndex }) {
  const t = useT()
  const [params, setParams] = useSearchParams()
  const typeFilter = (params.get('type') as TypeFilter | null) ?? 'all'
  const [selected, setSelected] = useState<string | null>(null)

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) v ? next.set(k, v) : next.delete(k)
    setParams(next, { replace: true })
  }
  const relations = index.relations.filter((r) => typeFilter === 'all' || r.type === typeFilter)
  const counts = { similar: 0, complementary: 0, different: 0 } as Record<RelationType, number>
  for (const r of index.relations) counts[r.type]++
  const selectRelation = (id: string) => {
    setSelected(id)
    void knowledgeRepository.recordDiscovery(id, 'explore').then(() => useKnowledgeRevision.getState().bump())
    document.getElementById(`rel-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  return (
    <div className="flex min-w-0 flex-col gap-10">
      <p className="-mt-6 text-small">
        <Link to={paths.app.ai} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-accent-ink underline underline-offset-2">
          <Sparkles className="size-4" aria-hidden="true" />{t('map.ask')}
        </Link>
      </p>

      <BrowseMap />

      {/* how episodes connect: map + accessible list */}
      <section aria-labelledby="explore-relations-title" className="min-w-0">
        <h2 id="explore-relations-title" className="text-h3 text-ink">{t('k.explore.relations')}</h2>
        <p className="mt-1 max-w-[60ch] text-small text-ink-muted"><bdi className="tabular-nums">{index.episodes.length}</bdi> {t('k.explore.indexed')} · {t('k.auto')}</p>
        <div className="mt-3">
          <SegmentedControl<TypeFilter> legend={t('k.explore.relationsFilter')} value={typeFilter} onChange={(v) => update({ type: v === 'all' ? null : v })}
            options={[
              { value: 'all', label: `${t('k.explore.allRelations')} (${index.relations.length})` },
              { value: 'similar', label: `${t('k.type.similar')} (${counts.similar})` },
              { value: 'complementary', label: `${t('k.type.complementary')} (${counts.complementary})` },
              { value: 'different', label: `${t('k.type.different')} (${counts.different})` },
            ]} />
        </div>
        {relations.length ? (
          <div className="mt-5 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <div className="lg:sticky lg:top-20 lg:self-start">
              <h3 className="mb-2 text-h4 text-ink">{t('k.map.title')}</h3>
              <KnowledgeMap index={index} relations={relations} selected={selected} onSelect={selectRelation} />
            </div>
            <ul className="min-w-0 space-y-4">
              {relations.map((r) => (
                <li key={r.id} id={`rel-${r.id}`} className={cn('scroll-mt-24 rounded-lg', selected === r.id && 'ring-2 ring-focus')}>
                  <RelationCard index={index} relation={r} via="explore" defaultOpen={selected === r.id} />
                </li>
              ))}
            </ul>
          </div>
        ) : <p className="mt-4 text-small text-ink-muted">{t('k.explore.noRelations')}</p>}
      </section>

      <section aria-label={t('k.next.title')}><NextIdea index={index} /></section>
    </div>
  )
}
