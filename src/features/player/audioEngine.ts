import { catalogRepository } from '@/services/repositories/catalogRepository'
import { listeningRepository } from '@/services/repositories/listeningRepository'
import type { Content } from '@/types/media'
import {
  CHECKPOINT_MS,
  FREE_DAILY_ALLOWANCE_MS,
  SKIP_MS,
  localDateKey,
} from './listeningMath'
import { usePlayer, type PauseReason } from './playerStore'

/**
 * The ONE audio instance of the app (spec SM-01 / AT-01) — a plain HTML <audio>
 * element created once and kept outside React, so navigating between pages never
 * stops or duplicates playback.
 *
 * Besides playing, it records what was *actually* heard:
 * - ListeningInterval: a media range played continuously. Pause, buffering,
 *   seeking and the end close the interval, so a seek is never counted as listening.
 * - Daily usage: real wall-clock playing time (pause/buffering/seeking excluded),
 *   checked against the free allowance; playback stops when it runs out.
 * - PlaybackProgress: a resume checkpoint every 5 s and on every pause.
 */
class AudioEngine {
  private audio: HTMLAudioElement | null = null
  private content: Content | null = null
  /** The interval currently being played, if any. */
  private open: { startMs: number; wallStart: number } | null = null
  private lastTickWall = 0
  private lastCheckpointWall = 0
  private pendingUsageMs = 0
  private persistedUsageMs = 0
  private balanceDate = localDateKey()
  private initPromise: Promise<void> | null = null

  private set = usePlayer.setState
  private get = usePlayer.getState

  /**
   * Loads today's usage and restores the last unfinished content (paused —
   * never autoplay), so the mini player survives a page reload. Safe to call many times.
   */
  init() {
    this.initPromise ??= (async () => {
      const balance = await listeningRepository.getBalance(this.balanceDate)
      this.persistedUsageMs = balance.usedMs
      this.set({ usedTodayMs: balance.usedMs })
      window.addEventListener('pagehide', () => void this.checkpoint())

      if (this.content) return
      const last = (await listeningRepository.listProgress())
        .filter((p) => !p.completed)
        .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
      const content = last ? catalogRepository.getContent(last.contentId) : undefined
      if (!last || !content?.audio) return
      this.content = content
      const a = this.element()
      a.src = content.audio.url
      a.currentTime = last.positionMs / 1000
      this.set({
        contentId: content.id,
        sessionId: last.sessionId,
        transport: 'paused',
        pauseReason: 'user',
        positionMs: last.positionMs,
        durationMs: last.durationMs,
      })
    })()
    return this.initPromise
  }

  private element() {
    if (this.audio) return this.audio
    const a = new Audio()
    a.preload = 'metadata'
    a.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(a.duration)) this.set({ durationMs: Math.round(a.duration * 1000) })
    })
    a.addEventListener('playing', () => {
      this.openInterval()
      this.set({ transport: 'playing', pauseReason: null })
    })
    a.addEventListener('pause', () => {
      if (a.ended) return
      this.stopCounting()
      // A pause from outside our controls (e.g. headset button) counts as a user pause.
      this.set({ transport: 'paused', pauseReason: this.get().pauseReason ?? 'user' })
      void this.checkpoint()
    })
    a.addEventListener('waiting', () => {
      this.stopCounting()
      this.set({ transport: 'buffering' })
    })
    a.addEventListener('seeking', () => this.set({ transport: 'seeking' }))
    a.addEventListener('seeked', () => {
      this.set({ positionMs: this.mediaMs() })
      if (!a.paused) {
        this.openInterval()
        this.set({ transport: 'playing' })
      } else this.set({ transport: 'paused' })
    })
    a.addEventListener('timeupdate', () => this.tick())
    a.addEventListener('ended', () => {
      this.stopCounting(this.get().durationMs)
      this.set({ transport: 'ended', positionMs: this.get().durationMs })
      void this.checkpoint(true)
    })
    a.addEventListener('error', () => {
      this.stopCounting()
      this.set({ transport: 'error' })
    })
    this.audio = a
    return a
  }

  private mediaMs() {
    return Math.round((this.audio?.currentTime ?? 0) * 1000)
  }

  // ---------- public controls ----------

  /**
   * Starts (or resumes) a content.
   * - default: resume the previous session where it stopped (spec: "Resume previous path")
   * - fromStart: a NEW session from 0 (spec: "replay new session")
   * - startAtMs/boundEndMs: bounded segment playback from Content Details
   */
  async start(content: Content, options: { fromStart?: boolean; startAtMs?: number; boundEndMs?: number } = {}) {
    if (!content.audio) return // no authorized audio → nothing to play (no fake playback)
    await this.init()
    const a = this.element()
    const same = this.content?.id === content.id
    const { fromStart = false, startAtMs, boundEndMs = null } = options

    if (same && !fromStart && startAtMs === undefined) {
      this.set({ boundEndMs })
      return this.play()
    }

    this.stopCounting()
    await this.checkpoint()

    const progress = await listeningRepository.getProgress(content.id)
    const resume = !fromStart && progress && !progress.completed
    let sessionId = resume ? progress.sessionId : null
    if (!sessionId) {
      sessionId = crypto.randomUUID()
      await listeningRepository.saveSession({
        id: sessionId,
        contentId: content.id,
        versionId: content.versionId,
        mode: 'free',
        startedAt: new Date().toISOString(),
        completedAt: null,
      })
    }
    const startMs = startAtMs ?? (resume ? progress.positionMs : 0)

    this.content = content
    this.set({
      contentId: content.id,
      sessionId,
      transport: 'loading',
      pauseReason: null,
      positionMs: startMs,
      durationMs: content.audio.durationMs,
      boundEndMs,
    })
    a.src = content.audio.url
    a.playbackRate = this.get().rate
    a.currentTime = startMs / 1000
    await this.play()
  }

  async play() {
    const a = this.audio
    if (!a || !this.content) return
    if (this.quotaExhausted()) {
      this.set({ transport: 'paused', pauseReason: 'quota' })
      return
    }
    if (a.ended) a.currentTime = 0
    try {
      await a.play()
    } catch (error) {
      // NotAllowedError = browser blocked autoplay; the user can press play again.
      if ((error as DOMException).name === 'NotAllowedError') this.set({ transport: 'paused', pauseReason: 'user' })
      else if ((error as DOMException).name !== 'AbortError') this.set({ transport: 'error' })
    }
  }

  pause(reason: PauseReason = 'user') {
    if (!this.audio || this.audio.paused) return
    this.set({ pauseReason: reason })
    this.audio.pause()
  }

  toggle() {
    if (!this.audio) return
    if (this.audio.paused) {
      this.set({ boundEndMs: null })
      void this.play()
    } else this.pause('user')
  }

  seek(ms: number) {
    const a = this.audio
    if (!a) return
    const target = Math.min(Math.max(0, ms), this.get().durationMs)
    this.stopCounting() // close the interval at the OLD position: the jump is not listening
    this.set({ positionMs: target, boundEndMs: null })
    a.currentTime = target / 1000
  }

  skip(direction: 1 | -1) {
    this.seek(this.mediaMs() + direction * SKIP_MS)
  }

  setRate(rate: number) {
    this.set({ rate })
    if (this.audio) this.audio.playbackRate = rate
  }

  // ---------- tracking ----------

  private openInterval() {
    const now = performance.now()
    this.open = { startMs: this.mediaMs(), wallStart: now }
    this.lastTickWall = now
    this.lastCheckpointWall = now
  }

  /** Adds wall-clock playing time since the last tick to today's usage. */
  private countUsage() {
    if (!this.open) return
    const now = performance.now()
    this.pendingUsageMs += now - this.lastTickWall
    this.lastTickWall = now
    this.set({ usedTodayMs: Math.round(this.persistedUsageMs + this.pendingUsageMs) })
  }

  /** Stop counting and save the interval that just ended. */
  private stopCounting(endMs = this.mediaMs()) {
    if (!this.open) return
    this.countUsage()
    const { startMs, wallStart } = this.open
    this.open = null
    const { sessionId, contentId } = this.get()
    if (sessionId && contentId && endMs > startMs) {
      void listeningRepository.addInterval({
        sessionId,
        contentId,
        startMs,
        endMs,
        wallMs: Math.round(performance.now() - wallStart),
        recordedAt: new Date().toISOString(),
      })
    }
  }

  private tick() {
    const position = this.mediaMs()
    this.set({ positionMs: position })
    if (!this.open) return
    this.countUsage()

    const { boundEndMs } = this.get()
    if (boundEndMs !== null && position >= boundEndMs) {
      this.pause('segment-end')
      return
    }
    if (this.quotaExhausted()) {
      this.pause('quota')
      return
    }
    if (performance.now() - this.lastCheckpointWall >= CHECKPOINT_MS) {
      // Split the interval so at most ~5 s is lost if the tab closes.
      this.stopCounting(position)
      this.openInterval()
      void this.checkpoint()
    }
  }

  private quotaExhausted() {
    this.rollDateIfNeeded()
    return this.persistedUsageMs + this.pendingUsageMs >= FREE_DAILY_ALLOWANCE_MS
  }

  private rollDateIfNeeded() {
    const today = localDateKey()
    if (today === this.balanceDate) return
    void this.flushUsage()
    this.balanceDate = today
    this.persistedUsageMs = 0
    this.set({ usedTodayMs: Math.round(this.pendingUsageMs) })
  }

  private async flushUsage() {
    const ms = Math.round(this.pendingUsageMs)
    if (ms <= 0) return
    this.pendingUsageMs -= ms
    const saved = await listeningRepository.addUsage(this.balanceDate, ms)
    this.persistedUsageMs = saved.usedMs
  }

  /** Saves resume position and usage. `completed` marks the session finished. */
  private async checkpoint(completed = false) {
    const { contentId, sessionId, positionMs, durationMs } = this.get()
    await this.flushUsage()
    if (!contentId || !sessionId) return
    const now = new Date().toISOString()
    await listeningRepository.saveProgress({ contentId, sessionId, positionMs, durationMs, completed, updatedAt: now })
    if (completed) {
      const session = await listeningRepository.getSession(sessionId)
      if (session) await listeningRepository.saveSession({ ...session, completedAt: now })
    }
  }
}

export const audioEngine = new AudioEngine()
