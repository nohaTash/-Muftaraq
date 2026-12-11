/** Listening data (spec ch.10 "Listening"). All timestamps are UTC ISO strings; durations in ms. */

export type ListeningMode = 'free' // 'interactive' arrives with branching (Phase 03)

export interface ListeningSession {
  id: string
  contentId: string
  versionId: string
  mode: ListeningMode
  startedAt: string
  completedAt: string | null
}

/** One continuous stretch of actually-played media. Seeks, pauses and buffering split intervals. */
export interface ListeningInterval {
  id?: number
  sessionId: string
  contentId: string
  /** Media time range that was heard. */
  startMs: number
  endMs: number
  /** Wall-clock time spent playing (differs from media time when speed ≠ 1). */
  wallMs: number
  recordedAt: string
}

/** Resume point — one per content. */
export interface PlaybackProgress {
  contentId: string
  sessionId: string
  positionMs: number
  durationMs: number
  completed: boolean
  updatedAt: string
}

/** Free-plan daily allowance usage. Key = local calendar date (reset timezone is TBD, AUD-06). */
export interface DailyListeningBalance {
  date: string
  usedMs: number
}
