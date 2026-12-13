import { useEffect, useState } from 'react'
import { useT } from '@/hooks/useT'
import { deferredRepository } from '@/services/repositories/branchingRepository'
import type { ContentSegment } from '@/types/media'
import type { BranchClip, BranchGraph } from '@/types/branching'
import { audioEngine } from './audioEngine'
import { formatClock } from './listeningMath'
import { usePlayer } from './playerStore'

/**
 * Seek bar built on a native range input: keyboard arrows, screen readers and
 * touch work out of the box. Segment boundaries are drawn as ticks.
 * While dragging we show the drag position and only seek on release, so a drag
 * is one seek (never counted as listening).
 */
export function Timeline({ segments, graph, clip }: { segments: ContentSegment[]; graph?: BranchGraph; clip?: BranchClip }) {
  const t = useT()
  const positionMs = usePlayer((s) => s.positionMs)
  const loadedDuration = usePlayer((s) => s.durationMs)
  const branch = usePlayer((s) => s.branch)
  const revision = usePlayer((s) => s.deferredRevision)
  const [deferred, setDeferred] = useState<ReadonlyMap<string, 'explored' | 'deferred'>>(new Map())
  const contentId = graph?.contentId
  const versionId = graph?.versionId
  useEffect(() => {
    if (!contentId) return
    let mounted = true
    void deferredRepository.list().then((rows) => {
      if (!mounted) return
      const states = new Map<string, 'explored' | 'deferred'>()
      for (const row of rows) {
        if (!row.dismissed && row.contentId === contentId && row.versionId === versionId) {
          states.set(row.forkId, row.options.some((option) => option.status === 'completed') ? 'explored' : 'deferred')
        }
      }
      setDeferred(states)
    }, () => {})
    return () => { mounted = false }
  }, [contentId, versionId, revision])
  const start = clip?.startMs ?? 0
  const end = clip?.endMs ?? loadedDuration
  const durationMs = Math.max(0, end - start)
  const [dragMs, setDragMs] = useState<number | null>(null)
  const shown = Math.max(start, Math.min(end, dragMs ?? positionMs))
  const pct = durationMs > 0 ? ((shown - start) / durationMs) * 100 : 0

  const commit = () => {
    if (dragMs !== null) audioEngine.seek(dragMs)
    setDragMs(null)
  }

  return (
    <div>
      <div className="relative h-11">
        {/* track */}
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-elevated">
          <div className="brand-path h-full rounded-full" style={{ width: `${pct}%` }} />
        </div>
        {/* segment boundaries */}
        {(clip ? [] : segments.slice(1)).map((s) => (
          <span
            key={s.id}
            aria-hidden="true"
            className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 rounded-full bg-canvas"
            style={{ insetInlineStart: `${(s.startMs / Math.max(durationMs, 1)) * 100}%` }}
          />
        ))}
        {clip ? null : graph?.forks.map((fork) => (
          <span key={fork.id} aria-hidden="true" className="absolute top-1/2 size-2 -translate-y-1/2 rotate-45 rounded-[2px] bg-brand-violet"
            style={{ insetInlineStart: `${(fork.atMs / Math.max(durationMs, 1)) * 100}%` }} />
        ))}
        <input
          type="range"
          min={start}
          max={Math.max(end, start + 1)}
          step={clip ? 50 : 1000}
          value={shown}
          aria-label={t('player.seek')}
          disabled={Boolean(branch.pending || branch.pathCompleted)}
          aria-valuetext={`${formatClock(shown - start)} / ${formatClock(durationMs)}`}
          onChange={(e) => setDragMs(Number(e.target.value))}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
          className="timeline-input absolute inset-0 h-full w-full cursor-pointer"
        />
      </div>
      {/* Current time sits at the reading start (right in Arabic), like the fill. */}
      <div className="mt-1.5 flex justify-between text-caption text-ink-muted tabular-nums">
        <bdi>{formatClock(shown - start)}</bdi>
        <span>{formatClock(durationMs)}</span>
      </div>
      {!clip && graph?.forks.length ? (
        <ul aria-label={t('branch.markers')} className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-caption text-ink-muted">
          {graph.forks.toSorted((a, b) => a.atMs - b.atMs).map((fork) => {
            const decision = branch.decisions.find((item) => item.forkId === fork.id)
            const state = branch.pending?.forkId === fork.id ? 'pending' : deferred.get(fork.id) ?? (decision
              ? typeof decision.choice === 'object' ? 'selected' : decision.choice === 'defer' ? 'deferred' : 'continued'
              : fork.atMs <= positionMs ? 'passed' : 'upcoming')
            return <li key={fork.id}><bdi>{formatClock(fork.atMs)}</bdi> · {t(state === 'deferred' ? 'branch.deferred.label' : `branch.marker.${state}`)}</li>
          })}
        </ul>
      ) : null}
    </div>
  )
}
