import { Link } from 'react-router'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { Discovery, KnowledgeIndex } from '@/types/knowledge'
import { RelationBadge, RelationCard } from './components'
import { lookup } from './engine'

export function DiscoveryHistory({ records, index }: { records: readonly Discovery[]; index?: KnowledgeIndex }) {
  const t = useT()
  const pick = useLocalized()
  const locale = usePreferences((state) => state.locale)
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })
  const relations = new Map(index?.relations.map((relation) => [relation.id, relation]))
  const passages = index && lookup(index).passage

  return (
    <section aria-labelledby="discovery-history-title" className="mt-8 min-w-0 border-t border-line pt-5">
      <h3 id="discovery-history-title" className="text-h3">{t('k.discovery.title')}</h3>
      {!records.length ? <p className="mt-2 text-small text-ink-muted">{t('k.discovery.empty')}</p> : null}
      <ul className="mt-3 space-y-3">
        {records.toSorted((a, b) => b.discoveredAt.localeCompare(a.discoveredAt)).map((record) => {
          const relation = relations.get(record.relationId)
          const first = relation && passages?.get(relation.a)
          const second = relation && passages?.get(relation.b)
          const date = new Date(record.discoveredAt)
          const label = (p: NonNullable<typeof first>) => {
            const content = catalogRepository.getContent(p.contentId)
            return content?.versionId === p.versionId ? pick(content.title) : p.contentId
          }
          return <li key={record.relationId} className="rounded-lg border border-line bg-surface p-4">
            <p className="flex flex-wrap gap-x-3 text-small text-ink-muted">
              {Number.isFinite(date.getTime()) ? <time dateTime={record.discoveredAt}>{dateFormat.format(date)}</time> : null}
              <span>{t(`k.discovery.via.${record.via}`)}</span>
            </p>
            {index && relation && first && second ? <>
              <div className="my-2 flex flex-wrap items-center gap-2">
                <RelationBadge type={relation.type} />
                <span className="text-small text-ink-muted">{t(relation.reviewStatus === 'reviewed' ? 'k.map.reviewedRelation' : 'k.autoRelation')}</span>
              </div>
              <p className="text-small">{label(first)} · {label(second)}</p>
              <Link className="mt-2 inline-flex min-h-11 items-center text-small text-accent-ink underline"
                to={paths.app.knowledgeTab('map') + '&' + new URLSearchParams({ mode: 'complete', relation: relation.id })}>
                {t('k.discovery.locate')}
              </Link>
              <details>
                <summary className="min-h-11 cursor-pointer py-2 text-small text-accent-ink">{t('k.discovery.inspect')}</summary>
                <RelationCard index={index} relation={relation} via="knowledge" defaultOpen />
              </details>
            </> : <p className="mt-2 break-words text-small text-ink-muted">
              {t('k.discovery.unavailable')} <bdi>{record.relationId}</bdi>
            </p>}
          </li>
        })}
      </ul>
    </section>
  )
}
