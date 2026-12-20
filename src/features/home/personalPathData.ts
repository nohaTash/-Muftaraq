import { coveredMs, coverageByMedia, intersectRanges } from '@/features/player/listeningMath'
import type { SavedItem } from '@/types/knowledge'
import type { LearningEvent, SessionEvidence } from '@/types/listening'
import type { Content, ContentSegment } from '@/types/media'

export interface PathStop {
  content: Content
  event: LearningEvent
  heardMs: number
  wallMs: number
  sections: ContentSegment[]
  saved: number
  isPrimary: boolean
}

export interface PathJourney {
  session: SessionEvidence['session']
  stops: PathStop[]
  lastAt: string
}

/** Each visit is a confirmed media start. Evidence is keyed to that visit and session. */
export function buildJourneys(
  getContent: (id: string) => Content | undefined,
  sessions: readonly SessionEvidence[],
  saved: readonly SavedItem[],
): PathJourney[] {
  return sessions.flatMap(({ session, events, intervals }) => {
    const stops = events.flatMap((event): PathStop[] => {
      if (event.kind !== 'original' && event.kind !== 'clip' && event.kind !== 'return') return []
      const content = getContent(event.contentId)
      if (!content || content.versionId !== event.versionId) return []
      const heard = intervals.filter((range) => range.sessionId === session.id && range.visit === event.order &&
        range.contentId === event.contentId && range.versionId === event.versionId && range.mediaId === event.mediaId)
      const coverage = coverageByMedia(heard)[0]
      const isPrimary = content.audio?.id === event.mediaId
      const sections = isPrimary && coverage ? content.segments.filter((segment) =>
        coveredMs(intersectRanges(coverage.ranges, segment.startMs, segment.endMs)) >=
        Math.min(60_000, (segment.endMs - segment.startMs) / 2)) : []
      const savedHere = saved.filter((item) => {
        const atMs = item.captureMs ?? item.startMs
        return item.sessionId === session.id && item.contentId === content.id && item.versionId === content.versionId &&
          (item.mediaId ? item.mediaId === event.mediaId : isPrimary) &&
          coverage?.ranges.some((range) => range.startMs <= atMs && range.endMs > atMs)
      })
      return [{ content, event, heardMs: coverage?.uniqueMs ?? 0, wallMs: coverage?.wallMs ?? 0, sections, saved: savedHere.length, isPrimary }]
    })
    return stops.length ? [{ session, stops, lastAt: events.at(-1)?.at ?? session.startedAt }] : []
  }).sort((a, b) => b.lastAt.localeCompare(a.lastAt))
}
