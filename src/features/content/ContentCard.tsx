import { Link } from 'react-router'
import { Play } from 'lucide-react'
import { formatMinutes, useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { audioEngine } from '@/features/player/audioEngine'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import type { Content } from '@/types/media'
import { ContentCover } from './ContentCover'

/**
 * Card: the card opens Details; the round button quick-plays (spec APP-01).
 * `progressPct` draws a resume bar for "Continue listening".
 */
export function ContentCard({ content, progressPct }: { content: Content; progressPct?: number }) {
  const t = useT()
  const pick = useLocalized()
  const locale = usePreferences((s) => s.locale)
  const program = catalogRepository.getProgram(content.programId)

  return (
    <div className="group relative w-44 shrink-0 sm:w-48">
      <div className="relative">
        <ContentCover
          tone={program?.tone ?? 'blue'}
          seed={Number(content.id.slice(-1))}
          className="aspect-square w-full rounded-lg transition-shadow duration-200 group-hover:shadow-md"
        />
        {progressPct !== undefined ? (
          <div className="absolute inset-x-3 bottom-3 h-1 overflow-hidden rounded-full bg-canvas/60" aria-hidden="true">
            <div className="brand-path h-full" style={{ width: `${progressPct}%` }} />
          </div>
        ) : null}
        {content.audio ? (
          <button
            type="button"
            onClick={() => void audioEngine.start(content)}
            aria-label={`${t('player.play')}: ${pick(content.title)}`}
            className="pressable absolute end-2.5 top-2.5 z-10 flex size-10 items-center justify-center rounded-full bg-ink text-canvas shadow-md hover:opacity-90"
          >
            <Play className="size-4 translate-x-px" fill="currentColor" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <Link to={paths.app.content(content.id)} className="mt-2.5 block rounded-xs after:absolute after:inset-0">
        <span className="line-clamp-2 text-body font-medium text-ink">{pick(content.title)}</span>
      </Link>
      <p className="mt-0.5 truncate text-caption text-ink-muted">
        {t(`content.type.${content.type}`)} ·{' '}
        {content.audio ? formatMinutes(content.audio.durationMs, locale) : t('content.audioUnavailable')}
      </p>
    </div>
  )
}
