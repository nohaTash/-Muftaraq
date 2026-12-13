import { create } from 'zustand'

/**
 * Transport state is kept separate from session state and pause reason
 * (spec APP-03: "Transport idle/loading/playing/paused/buffering/seeking/ended/error
 * separate from session and pause reason").
 */
export type Transport = 'idle' | 'loading' | 'playing' | 'paused' | 'buffering' | 'seeking' | 'ended' | 'error'
export type PauseReason = 'user' | 'quota' | 'context-switch' | 'segment-end'

export interface PlayerState {
  contentId: string | null
  sessionId: string | null
  transport: Transport
  pauseReason: PauseReason | null
  positionMs: number
  durationMs: number
  rate: number
  /** Today's free-plan usage, including not-yet-saved time. */
  usedTodayMs: number | null
  balanceUnavailable: boolean
  progressRevision: number
  progressUnavailable: boolean
  /** Set when playback must stop at a segment's end (bounded segment playback, APP-02). */
  boundEndMs: number | null
}

/**
 * Read-only for components: they subscribe with narrow selectors, e.g.
 * `usePlayer((s) => s.transport)`. Only audioEngine.ts writes to it.
 */
export const usePlayer = create<PlayerState>()(() => ({
  contentId: null,
  sessionId: null,
  transport: 'idle',
  pauseReason: null,
  positionMs: 0,
  durationMs: 0,
  rate: 1,
  usedTodayMs: null,
  balanceUnavailable: false,
  progressRevision: 0,
  progressUnavailable: false,
  boundEndMs: null,
}))
