import type { ListeningInterval } from '@/types/listening'

/** Free plan prototype allowance (spec ch.03): 30 minutes per day. */
export const FREE_DAILY_ALLOWANCE_MS = 30 * 60_000
/** Spec APP-03: speeds and ±15 s skip. */
export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const
export const SKIP_MS = 15_000
/** Spec APP-03: checkpoint proposed every 5 s. */
export const CHECKPOINT_MS = 5_000

/**
 * Union of listened media ranges (spec APP-04: "use union of listened media
 * intervals, not last position"). Overlaps from replays are merged.
 */
export function mergeIntervals(intervals: readonly Pick<ListeningInterval, 'startMs' | 'endMs'>[]) {
  const sorted = intervals
    .filter((i) => i.endMs > i.startMs)
    .map((i) => ({ startMs: i.startMs, endMs: i.endMs }))
    .toSorted((a, b) => a.startMs - b.startMs)
  const merged: { startMs: number; endMs: number }[] = []
  for (const i of sorted) {
    const last = merged.at(-1)
    if (last && i.startMs <= last.endMs) last.endMs = Math.max(last.endMs, i.endMs)
    else merged.push(i)
  }
  return merged
}

export const coveredMs = (intervals: readonly Pick<ListeningInterval, 'startMs' | 'endMs'>[]) =>
  mergeIntervals(intervals).reduce((sum, i) => sum + (i.endMs - i.startMs), 0)

export function intersectRanges(intervals: readonly Pick<ListeningInterval, 'startMs' | 'endMs'>[], startMs: number, endMs: number) {
  return intervals.map((interval) => ({ startMs: Math.max(startMs, interval.startMs), endMs: Math.min(endMs, interval.endMs) }))
}

/** A coordinate only has meaning within its content, version and media asset. */
export function coverageByMedia(intervals: readonly ListeningInterval[]) {
  const groups = new Map<string, ListeningInterval[]>()
  for (const interval of intervals) {
    // Old branch rows used the origin content ID with destination coordinates.
    if (interval.branch && (!interval.versionId || !interval.mediaId)) continue
    const key = JSON.stringify([interval.contentId, interval.versionId, interval.mediaId])
    const group = groups.get(key)
    if (group) group.push(interval)
    else groups.set(key, [interval])
  }
  return [...groups.values()].map((ranges) => ({
    source: ranges[0],
    ranges: mergeIntervals(ranges),
    uniqueMs: coveredMs(ranges),
    mediaMs: ranges.reduce((sum, range) => sum + range.endMs - range.startMs, 0),
    wallMs: ranges.reduce((sum, range) => sum + range.wallMs, 0),
  }))
}

/** Local calendar date key, e.g. '2026-12-05'. Reset timezone policy is TBD (AUD-06). */
export function localDateKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const remainingAllowanceMs = (usedMs: number, allowanceMs = FREE_DAILY_ALLOWANCE_MS) =>
  Math.max(0, allowanceMs - usedMs)

/** 754000 → '12:34', 3_754_000 → '1:02:34'. Digits are Latin for both languages. */
export function formatClock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** The segment that contains `positionMs` (or the last one at the very end). */
export function segmentAt<T extends { startMs: number; endMs: number }>(segments: T[], positionMs: number) {
  return segments.find((s) => positionMs >= s.startMs && positionMs < s.endMs) ?? segments.at(-1)
}
