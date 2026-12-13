import { LoaderCircle, Pause, Play } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { cn } from '@/utils/cn'
import { audioEngine } from './audioEngine'
import { usePlayer } from './playerStore'

/**
 * Play/pause for the loaded content. Playback symbols never mirror in RTL (spec ch.15).
 * size "lg" = full player, "md" = mini player.
 */
export function PlayPauseButton({ size }: { size: 'md' | 'lg' }) {
  const t = useT()
  const transport = usePlayer((s) => s.transport)
  const pending = usePlayer((s) => s.branch.pending)
  const playing = transport === 'playing' || transport === 'buffering' || transport === 'seeking'
  const busy = transport === 'loading' || transport === 'buffering'
  const Icon = busy ? LoaderCircle : playing ? Pause : Play

  return (
    <button
      type="button"
      onClick={() => audioEngine.toggle()}
      disabled={Boolean(pending)}
      aria-label={pending ? t('branch.pending') : playing ? t('player.pause') : t('player.play')}
      className={cn(
        'pressable flex shrink-0 items-center justify-center rounded-full bg-ink text-canvas hover:opacity-90 disabled:opacity-55',
        size === 'lg' ? 'size-16 [&_svg]:size-7' : 'size-11 [&_svg]:size-5',
      )}
    >
      <Icon aria-hidden="true" className={cn(busy && 'animate-spin', !playing && !busy && 'translate-x-px')} fill={busy ? 'none' : 'currentColor'} />
    </button>
  )
}
