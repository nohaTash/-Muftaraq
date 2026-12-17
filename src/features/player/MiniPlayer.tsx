import { Link } from 'react-router'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { ContentCover } from '@/features/content/ContentCover'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { paths } from '@/routes/paths'
import { PlayPauseButton } from './PlayPauseButton'
import { useCurrentContent } from './PlayerBits'
import { usePlayer } from './playerStore'
import { activeClip, getBranchGraph } from '@/features/branching/branchingEngine'
import type { BranchClip } from '@/types/branching'

/** Progress line on the mini player's top edge (own component → only it re-renders 4×/s). */
function MiniProgress({ clip }: { clip?: BranchClip }) {
  const positionMs = usePlayer((s) => s.positionMs)
  const durationMs = usePlayer((s) => s.durationMs)
  const min = clip?.startMs ?? 0
  const max = clip?.endMs ?? durationMs
  const progress = Math.min(100, Math.max(0, (positionMs - min) / Math.max(1, max - min) * 100))
  return (
    <div className="absolute inset-x-3 top-0 h-0.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
      <div className="brand-path h-full" style={{ width: `${progress}%` }} />
    </div>
  )
}

/**
 * Global mini player (spec ch.11). Rendered by AppShell above the tab bar while
 * something is loaded. "Absent" state = render nothing.
 */
export function MiniPlayer() {
  const t = useT()
  const pick = useLocalized()
  const content = useCurrentContent()
  const branch = usePlayer((s) => s.branch)
  if (!content) return null
  const program = catalogRepository.getProgram(content.programId)
  const current = activeClip(getBranchGraph(content), branch.active)

  return (
    <div className="relative mx-2 mb-2 flex items-center gap-3 rounded-lg border border-line bg-surface/95 p-2 pe-2.5 shadow-lg backdrop-blur-md lg:mx-auto lg:max-w-3xl">
      <MiniProgress clip={current?.clip} />
      <Link
        to={paths.app.player}
        aria-label={`${t('player.open')}: ${pick(content.title)}${branch.pending ? ` · ${t('branch.pending')}` : ''}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md"
      >
        <ContentCover tone={program?.tone} artworkId={content.id} className="size-11 shrink-0 rounded-sm" />
        <span className="min-w-0">
          <span className="block truncate text-body font-medium text-ink">{pick(content.title)}</span>
          <span className="block truncate text-caption text-ink-muted">
            {branch.pending ? t('branch.pending') : current ? pick(current.clip.title) : program ? pick(program.title) : null} · {t(`player.mode.${branch.mode}`)}
          </span>
        </span>
      </Link>
      <PlayPauseButton size="md" />
    </div>
  )
}
