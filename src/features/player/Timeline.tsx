import { useState } from 'react'
import { useT } from '@/hooks/useT'
import type { ContentSegment } from '@/types/media'
import { audioEngine } from './audioEngine'
import { formatClock } from './listeningMath'
import { usePlayer } from './playerStore'

/**
 * Seek bar built on a native range input: keyboard arrows, screen readers and
 * touch work out of the box. Segment boundaries are drawn as ticks.
 * While dragging we show the drag position and only seek on release, so a drag
 * is one seek (never counted as listening).
 */
export function Timeline({ segments }: { segments: ContentSegment[] }) {
  const t = useT()
  const positionMs = usePlayer((s) => s.positionMs)
  const durationMs = usePlayer((s) => s.durationMs)
  const [dragMs, setDragMs] = useState<number | null>(null)
  const shown = dragMs ?? positionMs
  const pct = durationMs > 0 ? (shown / durationMs) * 100 : 0

  const commit = () => {
    if (dragMs !== null) audioEngine.seek(dragMs)
    setDragMs(null)
  }

  return (
    <div>
      <div className="relative h-6">
        {/* track */}
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-elevated">
          <div className="brand-path h-full rounded-full" style={{ width: `${pct}%` }} />
        </div>
        {/* segment boundaries */}
        {segments.slice(1).map((s) => (
          <span
            key={s.id}
            aria-hidden="true"
            className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 rounded-full bg-canvas"
            style={{ insetInlineStart: `${(s.startMs / Math.max(durationMs, 1)) * 100}%` }}
          />
        ))}
        <input
          type="range"
          min={0}
          max={Math.max(durationMs, 1)}
          step={1000}
          value={shown}
          aria-label={t('player.seek')}
          aria-valuetext={`${formatClock(shown)} / ${formatClock(durationMs)}`}
          onChange={(e) => setDragMs(Number(e.target.value))}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
          className="timeline-input absolute inset-0 h-full w-full cursor-pointer"
        />
      </div>
      {/* Current time sits at the reading start (right in Arabic), like the fill. */}
      <div className="mt-1.5 flex justify-between text-caption text-ink-muted tabular-nums">
        <span>{formatClock(shown)}</span>
        <span>{formatClock(durationMs)}</span>
      </div>
    </div>
  )
}
