import { Link } from 'react-router'
import { Play } from 'lucide-react'
import { formatMinutes, useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { audioEngine } from '@/features/player/audioEngine'
import { usePlayer } from '@/features/player/playerStore'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import type { Content } from '@/types/media'
import { cn } from '@/utils/cn'
import { ContentCover } from './ContentCover'

/** Compact list row: the row opens Details, the round button quick-plays. */
export function ContentRow({ content }: { content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const locale = usePreferences((s) => s.locale)
  const isCurrent = usePlayer((s) => s.contentId === content.id)
  const program = catalogRepository.getProgram(content.programId)

  return (
    <li className="group relative flex items-center gap-3 rounded-md p-2 hover:bg-elevated">
      <ContentCover tone={program?.tone ?? 'blue'} seed={Number(content.id.slice(-1))} className="size-14 shrink-0 rounded-sm" />
      <div className="min-w-0 flex-1">
        <Link
          to={paths.app.content(content.id)}
          className={cn('block truncate text-body font-medium after:absolute after:inset-0', isCurrent ? 'text-accent-ink' : 'text-ink')}
        >
          {pick(content.title)}
        </Link>
        <p className="truncate text-caption text-ink-muted">
          {t(`content.type.${content.type}`)} ·{' '}
          {content.audio ? formatMinutes(content.audio.durationMs, locale) : t('content.audioUnavailable')}
        </p>
      </div>
      {content.audio ? (
        <button
          type="button"
          onClick={() => void audioEngine.start(content)}
          aria-label={`${t('player.play')}: ${pick(content.title)}`}
          className="pressable relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-canvas hover:opacity-90"
        >
          <Play className="size-4 translate-x-px" fill="currentColor" aria-hidden="true" />
        </button>
      ) : null}
    </li>
  )
}
