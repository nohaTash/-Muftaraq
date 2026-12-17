import { coveredMs, mergeIntervals } from '@/features/player/listeningMath'
import type { PathTransition } from '@/services/repositories/branchingRepository'
import type { SavedItem } from '@/types/knowledge'
import type { ListeningInterval } from '@/types/listening'
import type { Content, ContentSegment } from '@/types/media'

/** One episode on a journey, with what the listener really heard of it. */
export interface PathStop {
  content: Content
  heardMs: number
  /** Sections heard for at least half their length (or a minute). */
  sections: ContentSegment[]
  saved: number
  /** The fork that brought the listener here from the previous stop (absent on the first stop). */
  arrivedVia?: PathTransition
}

/** A chain of episodes linked by forks the listener actually took. */
export interface PathJourney {
  stops: PathStop[]
  /** Time of the latest move (ISO), for ordering journeys newest first. */
  lastAt: string
}

/**
 * Only moves the listener really made through a "go deeper" fork form a journey.
 * Episodes heard on their own are not part of the path.
 */
export function buildJourneys(
  getContent: (id: string) => Content | undefined,
  intervals: readonly ListeningInterval[],
  saved: readonly SavedItem[],
  transitions: readonly PathTransition[],
): PathJourney[] {
  const heardBy = new Map<string, ListeningInterval[]>()
  for (const interval of intervals) {
    if (interval.branch) continue // authored branch clips use their own clock
    heardBy.set(interval.contentId, [...(heardBy.get(interval.contentId) ?? []), interval])
  }
  const stopFor = (content: Content, arrivedVia?: PathTransition): PathStop => {
    const merged = mergeIntervals(heardBy.get(content.id) ?? [])
    const sections = content.segments.filter((segment) => {
      const heard = coveredMs(merged.flatMap((range) => {
        const startMs = Math.max(range.startMs, segment.startMs)
        const endMs = Math.min(range.endMs, segment.endMs)
        return endMs > startMs ? [{ startMs, endMs }] : []
      }))
      return heard >= Math.min(60_000, (segment.endMs - segment.startMs) / 2)
    })
    return {
      content,
      heardMs: coveredMs(merged),
      sections,
      saved: saved.filter((item) => item.contentId === content.id).length,
      ...(arrivedVia ? { arrivedVia } : {}),
    }
  }

  const journeys: PathJourney[] = []
  const seen = new Set<string>()
  for (const move of transitions.toSorted((a, b) => a.at.localeCompare(b.at))) {
    const key = `${move.fromContentId}>${move.diveId}>${move.toContentId}`
    if (seen.has(key)) continue // the same fork taken again adds nothing new
    const from = getContent(move.fromContentId)
    const to = getContent(move.toContentId)
    if (!from || !to) continue
    seen.add(key)
    // Continue the journey that ended where this move starts; otherwise this move opens a new one.
    const open = journeys.findLast((journey) => journey.stops.at(-1)?.content.id === from.id)
    if (open) {
      open.stops.push(stopFor(to, move))
      open.lastAt = move.at
    } else {
      journeys.push({ stops: [stopFor(from), stopFor(to, move)], lastAt: move.at })
    }
  }
  return journeys.toSorted((a, b) => b.lastAt.localeCompare(a.lastAt))
}
