import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Play } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { audioEngine } from '@/features/player/audioEngine'
import { formatClock } from '@/features/player/listeningMath'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { canPlayContent, type Content } from '@/types/media'
import { cn } from '@/utils/cn'

export function ContentMeta({ content, className }: { content: Content; className?: string }) {
  const t = useT()
  return (
    <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-ink-muted', className)}>
      <span>{t(`content.type.${content.type}`)}</span>
      <span aria-hidden="true">·</span>
      {canPlayContent(content) ? <bdi>{formatClock(content.audio.durationMs)}</bdi> : <span>{t(content.playbackRestricted ? 'details.restricted' : 'content.audioUnavailable')}</span>}
    </p>
  )
}

export function ContentPlayButton({ content, appearance = 'label', resume = false }: {
  content: Content
  appearance?: 'label' | 'icon'
  resume?: boolean
}) {
  const t = useT()
  const pick = useLocalized()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  if (!canPlayContent(content)) return null

  const label = t(resume ? 'home.resume' : 'content.play')
  const iconOnly = appearance === 'icon'
  const play = async () => {
    setPending(true)
    setFailed(false)
    try {
      await audioEngine.start(content)
      navigate(paths.app.player)
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="relative z-10 shrink-0">
      <Button
        aria-label={`${label}: ${pick(content.title)}`}
        aria-busy={pending || undefined}
        disabled={pending}
        className={cn('rounded-full', iconOnly ? 'size-11 px-0 shadow-md' : 'px-5')}
        onClick={() => void play()}
      >
        <Play className="size-4" fill="currentColor" aria-hidden="true" />
        {iconOnly ? null : label}
      </Button>
      {failed ? (
        <p role="alert" className={cn('mt-2 text-small text-error-ink', iconOnly && 'absolute end-0 w-52 rounded-sm bg-surface p-2 shadow-md')}>
          {t('home.playUnavailable')}
        </p>
      ) : null}
    </div>
  )
}
