import { catalogRepository } from '@/services/repositories/catalogRepository'
import { listeningRepository } from '@/services/repositories/listeningRepository'
import { canPlayContent, type Content } from '@/types/media'
import {
  CHECKPOINT_MS,
  FREE_DAILY_ALLOWANCE_MS,
  SKIP_MS,
  localDateKey,
} from './listeningMath'
import { usePlayer, type PauseReason } from './playerStore'

function newBalance(date = localDateKey()) {
  return { date, pendingMs: 0, savingMs: 0, savedMs: 0, ready: false }
}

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
  private balance = newBalance()
  private balanceRead: Promise<void> | null = null
  private initPromise: Promise<void> | null = null
  private startQueue = Promise.resolve()
  private checkpointQueue = Promise.resolve()
  private segmentTimer: number | undefined

  private set = usePlayer.setState
  private get = usePlayer.getState

  /**
   * Loads today's usage and restores the last unfinished content (paused —
   * never autoplay), so the mini player survives a page reload. Safe to call many times.
   */
  init() {
    this.initPromise ??= (async () => {
      await this.refreshBalance()
      const candidates = (await listeningRepository.listProgress())
        .filter((p) => !p.completed)
        .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      window.addEventListener('pagehide', (event) => {
        if (this.audio) this.set({ positionMs: this.mediaMs() })
        if (!event.persisted) this.stopCounting()
        this.saveCheckpoint()
      })
      for (const last of candidates) {
        const content = catalogRepository.getContent(last.contentId)
        if (!canPlayContent(content)) continue
        const session = await listeningRepository.getSession(last.sessionId)
        if (session?.contentId !== content.id || session.versionId !== content.versionId) continue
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
        break
      }
    })().catch((error: unknown) => {
      this.initPromise = null
      throw error
    })
    return this.initPromise
  }

  refreshBalance() {
    const date = localDateKey()
    if (this.balance.date !== date) {
      if (this.open) this.countUsage()
      void this.flushUsage().catch(() => this.set({ balanceUnavailable: true }))
      this.balance = newBalance(date)
      this.balanceRead = null
      this.set({ usedTodayMs: null, balanceUnavailable: false })
    }
    const balance = this.balance
    this.balanceRead ??= listeningRepository.getBalance(date).then(({ usedMs }) => {
      balance.savedMs = usedMs
      balance.ready = true
      if (this.balance !== balance) return
      this.set({ balanceUnavailable: false })
      this.showBalance()
      if (this.quotaExhausted()) this.pause('quota')
    }).catch((error: unknown) => {
      if (this.balance === balance) {
        this.balanceRead = null
        this.set({ usedTodayMs: null, balanceUnavailable: true })
      }
      throw error
    })
    return this.balanceRead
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
      this.set({ transport: 'paused', pauseReason: this.get().pauseReason ?? 'user', positionMs: this.mediaMs() })
      this.saveCheckpoint()
    })
    a.addEventListener('waiting', () => {
      this.stopCounting()
      this.set({ transport: 'buffering' })
    })
    a.addEventListener('seeking', () => {
      this.stopCounting(this.get().positionMs)
      this.set({ transport: 'seeking' })
    })
    a.addEventListener('seeked', () => {
      this.set({ positionMs: this.mediaMs() })
      if (!a.paused && a.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
        this.openInterval()
        this.set({ transport: 'playing' })
      } else this.set({ transport: a.paused ? 'paused' : 'buffering' })
    })
    a.addEventListener('timeupdate', () => this.tick())
    a.addEventListener('ended', () => {
      this.stopCounting(this.get().durationMs)
      this.set({ transport: 'ended', positionMs: this.get().durationMs })
      this.saveCheckpoint()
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
  start(content: Content, options: { fromStart?: boolean; startAtMs?: number; boundEndMs?: number } = {}) {
    const start = this.startQueue.then(() => this.loadAndPlay(content, options))
    this.startQueue = start.catch(() => {})
    return start
  }

  private async loadAndPlay(content: Content, options: { fromStart?: boolean; startAtMs?: number; boundEndMs?: number }) {
    if (!canPlayContent(content)) return
    await this.init()
    const a = this.element()
    const same = this.content?.id === content.id && this.content.versionId === content.versionId
    const { startAtMs, boundEndMs = null } = options
    const fromStart = options.fromStart || (same && (a.ended || this.get().transport === 'ended'))

    if (same && !fromStart) {
      if (startAtMs !== undefined && startAtMs !== this.mediaMs()) {
        this.stopCounting()
        a.currentTime = startAtMs / 1000
        this.set({ positionMs: startAtMs })
      }
      this.set({ boundEndMs })
      this.scheduleSegmentEnd()
      return this.play()
    }

    this.stopCounting()
    if (this.content) this.set({ positionMs: this.mediaMs() })
    a.pause()
    await this.checkpoint()

    const progress = await listeningRepository.getProgressForVersion(content.id, content.versionId)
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
    if (!a || !canPlayContent(this.content ?? undefined)) return
    await this.refreshBalance()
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
      if (this.get().pauseReason === 'segment-end') this.set({ boundEndMs: null })
      const replay = this.audio.ended && this.content
      const result = replay ? this.start(replay, { fromStart: true }) : this.play()
      void result.catch(() => this.set({ transport: 'error' }))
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
    this.scheduleSegmentEnd()
  }

  // ---------- tracking ----------

  private openInterval() {
    if (this.open) return
    const now = performance.now()
    this.open = { startMs: this.mediaMs(), wallStart: now }
    this.lastTickWall = now
    this.lastCheckpointWall = now
    this.scheduleSegmentEnd()
  }

  /** Adds wall-clock playing time since the last tick to today's usage. */
  private countUsage() {
    if (!this.open) return
    const now = performance.now()
    this.balance.pendingMs += now - this.lastTickWall
    this.lastTickWall = now
    this.showBalance()
  }

  /** Stop counting and save the interval that just ended. */
  private stopCounting(endMs = this.mediaMs()) {
    window.clearTimeout(this.segmentTimer)
    if (!this.open) return
    this.countUsage()
    const { boundEndMs } = this.get()
    if (boundEndMs !== null) endMs = Math.min(endMs, boundEndMs)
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
      }).catch(() => this.set({ progressUnavailable: true }))
    }
  }

  private tick() {
    const position = this.mediaMs()
    if (this.open && this.finishSegmentIfReached(position)) return
    this.set({ positionMs: position })
    if (!this.open) return
    if (localDateKey() !== this.balance.date) {
      void this.refreshBalance().catch(() => this.pause('user'))
    } else this.countUsage()

    if (this.quotaExhausted()) {
      this.pause('quota')
      return
    }
    if (performance.now() - this.lastCheckpointWall >= CHECKPOINT_MS) {
      // Split the interval so at most ~5 s is lost if the tab closes.
      this.stopCounting(position)
      this.openInterval()
      this.saveCheckpoint()
    }
  }

  private scheduleSegmentEnd() {
    window.clearTimeout(this.segmentTimer)
    const { boundEndMs, rate } = this.get()
    if (!this.open || !this.audio || this.audio.paused || boundEndMs === null) return
    this.segmentTimer = window.setTimeout(() => {
      if (!this.finishSegmentIfReached(this.mediaMs())) this.scheduleSegmentEnd()
    }, Math.max(16, (boundEndMs - this.mediaMs()) / rate))
  }

  private finishSegmentIfReached(position: number) {
    const a = this.audio
    const { boundEndMs } = this.get()
    if (!a || a.paused || boundEndMs === null || position < boundEndMs) return false
    this.stopCounting(boundEndMs)
    this.pause('segment-end')
    this.set({ positionMs: boundEndMs })
    a.currentTime = boundEndMs / 1000
    return true
  }

  private quotaExhausted() {
    return this.balance.ready && this.totalUsage() >= FREE_DAILY_ALLOWANCE_MS
  }

  private totalUsage() {
    const { savedMs, savingMs, pendingMs } = this.balance
    return savedMs + savingMs + pendingMs
  }

  private showBalance() {
    if (this.balance.ready) this.set({ usedTodayMs: Math.round(this.totalUsage()) })
  }

  private async flushUsage(balance = this.balance) {
    const ms = Math.round(balance.pendingMs)
    if (ms <= 0) return
    balance.pendingMs -= ms
    balance.savingMs += ms
    try {
      const saved = await listeningRepository.addUsage(balance.date, ms)
      balance.savedMs = saved.usedMs
    } catch (error) {
      balance.pendingMs += ms
      throw error
    } finally {
      balance.savingMs -= ms
      if (this.balance === balance) this.showBalance()
    }
  }

  private saveCheckpoint() {
    void this.checkpoint().catch(() => this.set({ progressUnavailable: true }))
  }

  /** Saves resume position and usage. `completed` marks the session finished. */
  private checkpoint() {
    const { contentId, sessionId, positionMs, durationMs, transport } = this.get()
    const balance = this.balance
    const completed = transport === 'ended'
    const updatedAt = new Date().toISOString()
    const save = this.checkpointQueue.then(async () => {
      await this.flushUsage(balance)
      if (!contentId || !sessionId) return
      await listeningRepository.saveProgress({ contentId, sessionId, positionMs, durationMs, completed, updatedAt })
      this.set((state) => ({ progressRevision: state.progressRevision + 1, progressUnavailable: false }))
      if (completed) {
        const session = await listeningRepository.getSession(sessionId)
        if (session) await listeningRepository.saveSession({ ...session, completedAt: updatedAt })
      }
    })
    this.checkpointQueue = save.catch(() => {})
    return save
  }
}

export const audioEngine = new AudioEngine()
