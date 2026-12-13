import { Link, useLocation, useSearchParams } from 'react-router'
import { ScreenScaffold } from '@/components/layout/ScreenScaffold'
import { getDraftContent } from '@/features/content-details/detailsData'
import { getBranchGraph } from '@/features/branching/branchingEngine'
import { formatClock } from '@/features/player/listeningMath'
import type { PlayerAnchor } from '@/features/player/PlayerContext'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'

export default function AiPage() {
  const t = useT()
  const pick = useLocalized()
  const [parameters] = useSearchParams()
  const draft = parameters.get('draft')?.trim().slice(0, 600)
  const contentId = parameters.get('content')
  const content = getDraftContent(contentId, parameters.get('version'))
  const anchor = (useLocation().state as { playerAnchor?: PlayerAnchor } | null)?.playerAnchor
  const currentAnchor = content && anchor?.contentId === content.id && anchor.versionId === content.versionId && Number.isFinite(anchor.originalMs)
    ? anchor : undefined
  const clip = getBranchGraph(content)?.forks.flatMap((fork) => fork.options.flatMap((option) => option.path.clips)).find((item) => item.id === currentAnchor?.clipId)
  const segment = content?.segments.find((item) => item.id === currentAnchor?.segmentId)
  const linkedSection = clip ?? segment
  const clipOffset = clip && currentAnchor?.clipMs !== undefined && currentAnchor.clipMs >= clip.startMs && currentAnchor.clipMs <= clip.endMs
    ? currentAnchor.clipMs - clip.startMs : undefined
  return (
    <ScreenScaffold screenId="APP-06">
      {draft ? (
        <section className="max-w-2xl rounded-md border border-line bg-surface p-5">
          {content ? (
            <p className="mb-3 text-small text-ink-muted">{t('details.ai.context')} <Link to={paths.app.content(content.id)} className="text-accent-ink underline">{pick(content.title)}</Link></p>
          ) : contentId ? <p className="mb-3 text-small text-ink-muted">{t('details.ai.contextUnavailable')}</p> : null}
          {currentAnchor ? <p className="mb-3 text-small text-ink-muted">{t('branch.draft.anchor')} <bdi>{formatClock(currentAnchor.originalMs)}</bdi>
            {linkedSection ? <> · {t('branch.draft.clip')} {pick(linkedSection.title)}</> : null}
            {clipOffset !== undefined ? <> · {t('branch.clipPosition')} <bdi>{formatClock(clipOffset)}</bdi></> : null}</p> : null}
          <label htmlFor="ai-draft" className="block text-h4 text-ink">{t('ai.draft.label')}</label>
          <textarea key={`${content?.versionId ?? ''}:${draft}`} id="ai-draft" dir="auto" aria-describedby="ai-draft-status" defaultValue={draft} rows={3} maxLength={600} className="mt-2 w-full resize-y rounded-sm border border-line-strong bg-canvas p-3 text-body-lg text-ink" />
          <p id="ai-draft-status" className="mt-2 text-small text-ink-muted">{t('ai.draft.status')}</p>
        </section>
      ) : null}
    </ScreenScaffold>
  )
}
