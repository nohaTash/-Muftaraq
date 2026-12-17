import { Link, useLocation, useSearchParams } from 'react-router'
import { PageHeader } from '@/components/layout/PageHeader'
import { getDraftContent } from '@/features/content-details/detailsData'
import { getBranchGraph } from '@/features/branching/branchingEngine'
import { Assistant } from '@/features/knowledge/Assistant'
import { formatClock } from '@/features/player/listeningMath'
import type { PlayerAnchor } from '@/features/player/PlayerContext'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'

/**
 * Muftaraq AI (APP-06). The editable draft handoff from Home, Details and the Player is kept;
 * the question now runs against every indexed episode (features/knowledge/Assistant).
 */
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

  const context = draft ? (
    <div className="mt-3 space-y-1">
      {content ? (
        <p className="text-small text-ink-muted">{t('details.ai.context')} <Link to={paths.app.content(content.id)} className="text-accent-ink underline">{pick(content.title)}</Link></p>
      ) : contentId ? <p className="text-small text-ink-muted">{t('details.ai.contextUnavailable')}</p> : null}
      {currentAnchor ? <p className="text-small text-ink-muted">{t('branch.draft.anchor')} <bdi>{formatClock(currentAnchor.originalMs)}</bdi>
        {linkedSection ? <> · {t('branch.draft.clip')} {pick(linkedSection.title)}</> : null}
        {clipOffset !== undefined ? <> · {t('branch.clipPosition')} <bdi>{formatClock(clipOffset)}</bdi></> : null}</p> : null}
    </div>
  ) : null

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <PageHeader title={t('screen.APP-06.title')} description={t('screen.APP-06.purpose')} />
      {/* key: a new draft from another screen resets the question field */}
      <Assistant key={`${content?.versionId ?? ''}:${draft ?? ''}`} initialQuestion={draft ?? ''} context={context} />
    </div>
  )
}
