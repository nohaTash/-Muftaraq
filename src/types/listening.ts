import type { ForkDecision } from './branching'
import type { MediaIdentity } from './media'

/** Listening data (spec ch.10 "Listening"). All timestamps are UTC ISO strings; durations in ms. */

export type ListeningMode = 'free' | 'interactive'

export interface ListeningSession {
  id: string
  contentId: string
  versionId: string
  mode: ListeningMode
  startedAt: string
  completedAt: string | null
  exploration?: { recordId: string; optionId: string; originSessionId: string }
}

/** One continuous stretch of actually-played media. Seeks, pauses and buffering split intervals. */
export interface ListeningInterval {
  id?: number
  sessionId: string
  contentId: string
  versionId?: string
  mediaId?: string
  order?: number
  visit?: number
  /** Media time range that was heard. */
  startMs: number
  endMs: number
  /** Wall-clock time spent playing (differs from media time when speed ≠ 1). */
  wallMs: number
  recordedAt: string
  /** Absent for an original-episode interval. Branch intervals use their own media clock. */
  branch?: { forkId: string; optionId: string; clipId: string; assetId: string }
}

export interface LearningEvent extends MediaIdentity {
  sessionId: string
  order: number
  at: string
  positionMs: number
  kind: 'original' | 'encounter' | 'decision' | 'clip' | 'return' | 'divergent-end' | 'deferred-end' | 'original-end' | 'unavailable'
  forkId?: string
  optionId?: string
  clipId?: string
  decision?: ForkDecision
}

export interface SessionEvidence {
  session: ListeningSession
  intervals: ListeningInterval[]
  events: LearningEvent[]
}

/** Resume point — one per content. */
export interface PlaybackProgress {
  contentId: string
  sessionId: string
  positionMs: number
  durationMs: number
  completed: boolean
  updatedAt: string
  rate?: number
}

/** Free-plan daily allowance usage. Key = local calendar date (reset timezone is TBD, AUD-06). */
export interface DailyListeningBalance {
  date: string
  usedMs: number
}
