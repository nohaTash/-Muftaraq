import { CircleDot, GitFork, LibraryBig } from 'lucide-react'
import { Link } from 'react-router'
import { getBranchGraph } from '@/features/branching/branchingEngine'
import { formatClock } from '@/features/player/listeningMath'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { Category, Content } from '@/types/media'
import type { ForkPoint } from '@/types/branching'
import type { KnowledgeRecord } from './detailsData'

export function ContentKnowledge({ content, categories, items = [] }: {
  content: Content
  categories: readonly Category[]
  items?: readonly KnowledgeRecord[]
}) {
  const t = useT()
  const pick = useLocalized()
  const branches = getBranchGraph(content)?.forks ?? []
  const branching = branches.length > 0 || content.type === 'interactive' || content.type === 'branching-story'
  return (
    <div className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:gap-10">
      <section aria-labelledby="indexed-knowledge" className="min-w-0">
        <h2 id="indexed-knowledge" className="text-h2 text-ink">{t('details.knowledgeHeading')}</h2>
        {items.length ? <ul className="mt-3 divide-y divide-line">{items.map((item) => <KnowledgeItem key={item.id} {...item} />)}</ul> : (
          <p className="mt-2 flex items-start gap-2 text-small text-ink-muted"><LibraryBig className="mt-0.5 size-4 shrink-0 text-accent-ink" aria-hidden="true" />{t('details.knowledgeUnavailable')}</p>
        )}
        {branching ? <ContentBranchPreview branches={branches} /> : null}
      </section>
      {categories.length ? (
        <section aria-labelledby="knowledge-categories" className="min-w-0 rounded-md border border-line bg-surface p-4 sm:p-5">
          <h2 id="knowledge-categories" className="text-h4 text-ink">{t('details.programCategories')}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {categories.map((category) => <li key={category.id}><Link to={{ pathname: paths.app.home, search: new URLSearchParams({ category: category.id }).toString() }} className="inline-flex min-h-11 items-center rounded-full bg-elevated px-3 py-1 text-small text-accent-ink hover:underline">{pick(category.title)}</Link></li>)}
          </ul>
        </section>
      ) : null}
    </div>
  )
}

export function KnowledgeItem(item: KnowledgeRecord) {
  const t = useT()
  const pick = useLocalized()
  const { contentId, versionId, segmentId, timestampMs, speaker } = item.evidence
  const source = catalogRepository.getContent(contentId)
  const matchingSource = source?.versionId === versionId ? source : undefined
  const segment = matchingSource?.segments.find((candidate) => candidate.id === segmentId)
  return (
    <li className="py-4">
      <p className="text-caption font-medium text-accent-ink">
        {t(`details.knowledge.${item.kind}`)} · {t(item.kind === 'relationship' ? `details.knowledge.${item.certainty}` : `details.knowledge.${item.origin}`)}
      </p>
      {item.kind === 'quote' ? <blockquote className="mt-2 border-s-2 border-accent ps-3 text-body-lg text-ink">{pick(item.text)}</blockquote> : <p className="mt-2 text-body text-ink">{pick(item.text)}</p>}
      <p className="mt-2 flex flex-wrap gap-x-2 text-caption text-ink-muted">
        {matchingSource ? <Link className="text-accent-ink underline" to={paths.app.content(contentId)}>{pick(matchingSource.title)}</Link> : <bdi>{contentId}</bdi>}
        <span>{t('details.knowledge.version')} <bdi>{versionId}</bdi></span>
        {timestampMs !== undefined ? <bdi>{formatClock(timestampMs)}</bdi> : null}
        {segmentId ? <span>{segment ? pick(segment.title) : <bdi>{segmentId}</bdi>}</span> : null}
        {speaker ? <span>{pick(speaker)}</span> : null}
      </p>
    </li>
  )
}

function ContentBranchPreview({ branches }: { branches: readonly ForkPoint[] }) {
  const t = useT()
  const pick = useLocalized()
  return (
    <section aria-labelledby="details-branch-title" className="mt-7 border-t border-line pt-4">
      <h3 id="details-branch-title" className="flex items-center gap-2 text-h4 text-ink"><GitFork className="size-4 text-accent-ink" aria-hidden="true" />{t('details.branch')}</h3>
      {branches.length ? (
        <details className="mt-2">
          <summary className="min-h-11 cursor-pointer py-2 text-small text-accent-ink">{t('details.branch.reveal')}</summary>
          <ol className="ms-2 space-y-3 border-s border-line ps-4 py-2">
            {branches.map((branch) => (
              <li key={branch.id}>
                <p className="flex items-center gap-2 text-small font-medium text-ink"><CircleDot className="size-3.5 text-accent-ink" aria-hidden="true" /><bdi>{formatClock(branch.atMs)}</bdi>{pick(branch.context)}</p>
                <ul className="mt-1 space-y-1 border-s border-dashed border-line ms-2 ps-3 text-small text-ink-muted">
                  {branch.options.map((option) => (
                    <li key={option.id}>
                      {pick(option.title)} · {t(`details.branch.${option.path.kind}`)} · <bdi>{formatClock(option.path.clips.reduce((sum, clip) => sum + clip.endMs - clip.startMs, 0))}</bdi>
                      {option.path.kind === 'return' ? <> · {t('details.branch.returnAt')} <bdi>{formatClock(option.path.returnAtMs)}</bdi></> : null}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </details>
      ) : <p className="mt-1 text-small text-ink-muted">{t('details.branch.unavailable')}</p>}
    </section>
  )
}
