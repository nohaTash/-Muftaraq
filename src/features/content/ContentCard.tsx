import { Link } from 'react-router'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { formatClock } from '@/features/player/listeningMath'
import { usePlayer } from '@/features/player/playerStore'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { paths } from '@/routes/paths'
import type { PlaybackProgress } from '@/types/listening'
import { canPlayContent, type Content } from '@/types/media'
import { cn } from '@/utils/cn'
import { ContentCover } from './ContentCover'
import { ContentMeta, ContentPlayButton } from './ContentActions'

/** Editorial card with an independent play control and an optional committed resume point. */
export function ContentCard({ content, progress, className }: { content: Content; progress?: PlaybackProgress; className?: string }) {
  const t = useT()
  const pick = useLocalized()
  const program = catalogRepository.getProgram(content.programId)
  const resumeBranch = usePlayer((state) => progress?.sessionId === state.sessionId ? state.branch : undefined)
  const duration = progress?.durationMs || content.audio?.durationMs || 0
  const position = progress ? Math.min(duration, Math.max(0, progress.positionMs)) : 0

  return (
    <article className={cn('group relative min-w-0', progress && 'grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-center gap-4 rounded-lg border border-line bg-surface p-3 sm:gap-5 sm:p-4', className)}>
      <div className="relative">
        <ContentCover artworkId={content.id} tone={program?.tone} className={cn('w-full rounded-md', progress ? 'aspect-square' : 'aspect-[4/3]')} />
        {!progress && canPlayContent(content) ? (
          <div className="absolute end-2.5 bottom-2.5">
            <ContentPlayButton content={content} appearance="icon" />
          </div>
        ) : null}
      </div>
      <div className={cn('min-w-0', !progress && 'pt-3')}>
        {program ? <p className="text-caption font-medium text-accent-ink">{pick(program.title)}</p> : null}
        <h3 className="mt-1 text-h4 text-ink">
          <Link to={paths.app.content(content.id)} className="rounded-xs after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">
            {pick(content.title)}
          </Link>
        </h3>
        <ContentMeta className="mt-1" content={content} />
        {progress ? (
          <div className="mt-3 space-y-2">
            {duration > 0 ? (
              <>
                <progress value={position} max={duration} aria-label={t('home.progress')} className="block h-1.5 w-full max-w-xs accent-accent" />
                <p className="text-caption text-ink-muted">{t(resumeBranch?.mode === 'interactive' ? 'player.mode.interactive' : 'player.mode.free')} <span aria-hidden="true">·</span> <bdi>{formatClock(duration - position)}</bdi> {t('home.remaining')}
                  {resumeBranch?.pending ? <> <span aria-hidden="true">·</span> {t('branch.pending')}</> : null}
                </p>
              </>
            ) : null}
            <ContentPlayButton content={content} resume />
          </div>
        ) : null}
      </div>
    </article>
  )
}
