import { catalogRepository } from '@/services/repositories/catalogRepository'
import { listeningRepository } from '@/services/repositories/listeningRepository'
import { branchingRepository, deferredRepository } from '@/services/repositories/branchingRepository'
import { activeClip, afterClip, clipIdentity, crossedForks, emptyBranchSession, encounterFork, getBranchGraph, resolveClipSource, resolveFork, restoreBranch } from '@/features/branching/branchingEngine'
import { usePreferences } from '@/stores/preferencesStore'
import type { ActiveBranch, BranchCheckpoint, BranchGraph, ForkChoice, ForkDecision, ForkPoint } from '@/types/branching'
import type { LearningEvent, ListeningInterval, ListeningMode, ListeningSession, PlaybackProgress, SessionEvidence } from '@/types/listening'
import { canPlayContent, mediaSourceUrl, type Content, type MediaAsset } from '@/types/media'
import {
  CHECKPOINT_MS,
  FREE_DAILY_ALLOWANCE_MS,
  PLAYBACK_RATES,
  SKIP_MS,
  localDateKey,
} from './listeningMath'
import { usePlayer, type PauseReason } from './playerStore'

export function supportsInteractive(content?: Content | null) {
  return Boolean(getBranchGraph(content ?? undefined))
}

function newBalance(date = localDateKey()) {
  return { date, pendingMs: 0, savingMs: 0, savedMs: 0, ready: false }
}

type MediaKind = 'audio' | 'video'

interface StartOptions {
  fromStart?: boolean
  startAtMs?: number
  boundEndMs?: number
  mode?: ListeningMode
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
  /** The ONE active media element: <audio> for audio content, <video> for video content. */
  private audio: HTMLMediaElement | null = null
  private mediaKind: MediaKind = 'audio'
  private content: Content | null = null
  /** The interval currently being played, if any. */
  private open: { startMs: number; wallStart: number; consent: boolean } | null = null
  private lastTickWall = 0
  private lastCheckpointWall = 0
  private balance = newBalance()
  private balanceRead: Promise<void> | null = null
  private initPromise: Promise<void> | null = null
  private startQueue = Promise.resolve()
  private checkpointQueue = Promise.resolve()
  private segmentTimer: number | undefined
  private graph: BranchGraph | undefined
  private seen = new Set<string>()
  private freeCrossings = new Set<string>()
  private lastMediaMs = 0
  private enteredClipAt: number | undefined
  private decisionTimer: number | undefined
  private deadline: number | undefined
  private deferredWrites = Promise.resolve()
  private readonly sessions = new Map<string, ListeningSession>()
  private readonly progress = new Map<string, PlaybackProgress>()
  private readonly branchSnapshots = new Map<string, BranchCheckpoint>()
  private readonly intervals = new Map<string, ListeningInterval[]>()
  private readonly events = new Map<string, LearningEvent[]>()
  private readonly remembered = new Set<string>()
  private order = 0
  private visit: number | undefined
  private entering: 'original' | 'clip' | 'return' = 'original'
  private playRequest = 0
  private expectedSource = ''
  private cleanupInstalled = false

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
        .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      this.installLifecycle()
      for (const last of candidates) {
        const content = catalogRepository.getContent(last.contentId)
        if (!canPlayContent(content)) continue
        const session = await listeningRepository.getSession(last.sessionId)
        if (session?.contentId !== content.id || session.versionId !== content.versionId) continue
        const graph = getBranchGraph(content)
        const saved = graph ? await branchingRepository.get(last.sessionId) : undefined
        if (!usePreferences.getState().listeningHistory && !saved?.branch.remember) continue
        if (last.completed && !saved?.branch.pathCompleted) continue
        this.content = content
        this.graph = graph
        const branch = saved && restoreBranch(content, saved, last.sessionId)
        const rate = branch && saved ? saved.rate : PLAYBACK_RATES.find((value) => value === last.rate) ?? 1
        const current = branch && activeClip(this.graph, branch.active)
        const originalMs = branch && saved ? saved.originalMs : last.positionMs
        const positionMs = current && saved ? saved.positionMs : originalMs
        this.seen = new Set(branch ? branch.decisions.map((decision) => decision.forkId) : [])
        this.sessions.set(session.id, session)
        if (branch?.remember) this.remembered.add(session.id)
        await this.restoreOrder(session.id)
        this.set({
          contentId: content.id,
          sessionId: last.sessionId,
          transport: 'paused',
          pauseReason: branch && branch.pending ? 'decision' : 'user',
          positionMs,
          originalMs,
          boundEndMs: current ? current.clip.endMs : null,
          durationMs: current ? current.clip.media.durationMs : content.audio.durationMs,
          rate,
          branch: branch || emptyBranchSession(),
        })
        this.setMedia(current?.clip.media ?? content.audio, positionMs, current ? 'clip' : 'original')
        break
      }
    })().catch((error: unknown) => {
      this.initPromise = null
      throw error
    })
    return this.initPromise
  }

  private installLifecycle() {
    if (this.cleanupInstalled) return
    this.cleanupInstalled = true
    window.addEventListener('pagehide', () => {
      this.suspendDecision()
      if (this.audio) this.setPosition(this.mediaMs())
      this.pause('context-switch')
      this.saveCheckpoint()
    })
    usePreferences.subscribe((current, previous) => {
      if (current.listeningHistory === previous.listeningHistory || !this.open) return
      this.stopCounting()
      if (this.audio && !this.audio.paused && !this.audio.seeking) this.openInterval()
    })
  }

  refreshBalance(force = false) {
    const date = localDateKey()
    if (this.balance.date !== date) {
      if (this.open) this.countUsage()
      void this.flushUsage().catch(() => this.set({ balanceUnavailable: true }))
      this.balance = newBalance(date)
      this.balanceRead = null
      this.set({ usedTodayMs: null, balanceUnavailable: false })
    }
    if (force && this.balance.savingMs === 0) this.balanceRead = null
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

  private element(kind: MediaKind = this.mediaKind) {
    if (this.audio && this.mediaKind === kind) return this.audio
    if (this.audio) {
      // Switching between audio and video content: release the previous element completely.
      const previous = this.audio
      this.stopCounting()
      this.audio = null
      previous.pause()
      previous.removeAttribute('src')
      previous.load()
      previous.remove()
    }
    this.mediaKind = kind
    const a: HTMLMediaElement = kind === 'video' ? createVideoElement() : new Audio()
    // Events from a released element must never change the current state.
    const on = (type: string, listener: () => void) => a.addEventListener(type, () => {
      if (this.audio === a && (!a.currentSrc || a.currentSrc === this.expectedSource)) listener()
    })
    a.preload = 'metadata'
    on('loadedmetadata', () => {
      if (!Number.isFinite(a.duration)) return
      const durationMs = Math.round(a.duration * 1000)
      const { boundEndMs, branch, positionMs } = this.get()
      if (branch.active && (durationMs + 150 < (boundEndMs ?? 0) || positionMs >= durationMs)) {
        this.markUnavailable()
        return
      }
      this.set({ durationMs })
    })
    on('playing', () => {
      if (a.paused || a.seeking || this.get().branch.pending || this.get().branch.unavailable) return
      this.beginVisit()
      this.openInterval()
      this.set({ transport: 'playing', pauseReason: null })
    })
    on('pause', () => {
      if (a.ended || !a.paused || this.get().transport === 'loading' || this.get().transport === 'ended') return
      this.stopCounting()
      // A pause from outside our controls (e.g. headset button) counts as a user pause.
      this.setPosition(this.mediaMs())
      this.set({ transport: 'paused', pauseReason: this.get().pauseReason ?? 'user' })
      this.saveCheckpoint()
    })
    on('waiting', () => {
      if (a.paused) return
      this.stopCounting()
      this.set({ transport: 'buffering' })
    })
    on('seeking', () => {
      if (this.get().branch.pathCompleted || this.get().transport === 'ended') return
      this.stopCounting(this.get().positionMs)
      const clip = activeClip(this.graph, this.get().branch.active)?.clip
      if (clip && (this.mediaMs() < clip.startMs || this.mediaMs() >= clip.endMs)) {
        a.currentTime = Math.min(clip.endMs - 1, Math.max(clip.startMs, this.mediaMs())) / 1000
      }
      this.set({ transport: 'seeking' })
    })
    on('seeked', () => {
      if (this.get().branch.pathCompleted || this.get().transport === 'ended') return
      this.setPosition(this.mediaMs())
      if (!a.paused && a.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
        this.beginVisit()
        this.openInterval()
        this.set({ transport: 'playing' })
      } else this.set({ transport: a.paused ? 'paused' : 'buffering' })
    })
    on('timeupdate', () => this.tick())
    // Speed changed from the video's own controls keeps the app's speed selector in sync.
    on('ratechange', () => { if (this.get().rate !== a.playbackRate) this.set({ rate: a.playbackRate }) })
    on('ended', () => {
      if (!a.ended || this.get().branch.pathCompleted || this.get().transport === 'ended') return
      if (this.get().branch.active) {
        const bound = this.get().boundEndMs
        if (bound !== null && this.mediaMs() + 150 < bound) this.markUnavailable()
        else this.completeBranchClip()
        return
      }
      this.stopCounting(this.get().durationMs)
      this.setPosition(this.get().durationMs)
      this.set({ transport: 'ended' })
      this.log('original-end')
      this.saveCheckpoint()
    })
    on('error', () => {
      if (this.get().branch.active) {
        this.markUnavailable()
        return
      }
      this.stopCounting()
      this.set({ transport: 'error' })
    })
    this.audio = a
    return a
  }

  private setMedia(media: MediaAsset, positionMs: number, entering: typeof this.entering) {
    const source = mediaSourceUrl(media)
    if (!source) {
      this.markUnavailable()
      return
    }
    this.playRequest++
    const element = this.element(media.video ? 'video' : 'audio')
    this.expectedSource = new URL(source, document.baseURI).href
    this.entering = entering
    this.visit = undefined
    if (element.src !== this.expectedSource || element.error) element.src = source
    element.playbackRate = this.get().rate
    element.currentTime = positionMs / 1000
  }

  private mediaMs() {
    return Math.round((this.audio?.currentTime ?? 0) * 1000)
  }

  private setPosition(positionMs: number) {
    if (this.get().branch.active) this.set({ positionMs })
    else this.set({ positionMs, originalMs: positionMs })
  }

  /** The current <video> element, when the loaded content is a video (for the player's video surface). */
  videoElement(): HTMLVideoElement | null {
    return this.audio instanceof HTMLVideoElement ? this.audio : null
  }

  // ---------- public controls ----------

  /**
   * Starts (or resumes) a content.
   * - default: resume the previous session where it stopped (spec: "Resume previous path")
   * - fromStart: a NEW session from 0 (spec: "replay new session")
   * - startAtMs/boundEndMs: bounded segment playback from Content Details
   */
  start(content: Content, options: StartOptions = {}) {
    const start = this.startQueue.then(() => this.loadAndPlay(content, options))
    this.startQueue = start.catch(() => {})
    return start
  }

  startKnowledgeSource(content: Content, atMs: number) {
    const start = this.startQueue.then(async () => {
      await this.init()
      if (this.get().branch.pending) return 'pending' as const
      await this.loadAndPlay(content, { startAtMs: atMs })
      return 'started' as const
    })
    this.startQueue = start.then(() => undefined, () => undefined)
    return start
  }

  seekKnowledgeSource(content: Content, atMs: number) {
    const { branch } = this.get()
    if (branch.pending) return 'pending' as const
    const origin = this.content
    const current = activeClip(this.graph, branch.active)
    const source = current && origin ? resolveClipSource(origin, current.clip) : undefined
    if (!this.audio || branch.pathCompleted || (current && !source) ||
        (source?.content ?? origin)?.id !== content.id || (source?.content ?? origin)?.versionId !== content.versionId ||
        (source?.media ?? origin?.audio)?.id !== content.audio?.id ||
        (current && (atMs < current.clip.startMs || atMs >= current.clip.endMs))) return 'unavailable' as const
    this.seek(atMs)
  }

  get activeMediaPositionMs() {
    return this.audio && !['loading', 'seeking'].includes(this.get().transport) ? this.mediaMs() : this.get().positionMs
  }

  private async loadAndPlay(content: Content, options: StartOptions, play = true) {
    if (!canPlayContent(content)) return
    await this.init()
    const graph = getBranchGraph(content)
    if (options.mode === 'interactive' && !supportsInteractive(content)) return
    const same = this.content?.id === content.id && this.content.versionId === content.versionId
    const { startAtMs, boundEndMs = null } = options
    const fromStart = options.fromStart || (same && (this.audio?.ended || this.get().transport === 'ended' || this.get().branch.pathCompleted))

    if (same && !fromStart && this.audio) {
      if (options.mode) this.setMode(options.mode)
      const { branch } = this.get()
      if (branch.pending) return
      if (branch.active) {
        if (startAtMs === undefined) return this.play()
        // An explicit chapter/timestamp action leaves the branch without claiming its completion.
        this.loadOriginal(startAtMs, false)
      }
      const a = this.audio
      if (startAtMs !== undefined && startAtMs !== this.mediaMs()) {
        this.stopCounting()
        a.currentTime = startAtMs / 1000
        this.setPosition(startAtMs)
      }
      this.set({ boundEndMs })
      this.scheduleSegmentEnd()
      if (play) this.tryPlay()
      return
    }

    this.stopCounting()
    this.suspendDecision()
    if (this.content) this.setPosition(this.mediaMs())
    this.playRequest++
    this.audio?.pause()
    await this.checkpoint()

    await this.refreshBalance(true)
    const progress = await this.getProgress(content)
    const resume = !fromStart && progress && !progress.completed
    let sessionId = resume ? progress.sessionId : null
    if (!sessionId) {
      sessionId = crypto.randomUUID()
      this.sessions.set(sessionId, {
        id: sessionId,
        contentId: content.id,
        versionId: content.versionId,
        mode: options.mode ?? 'free',
        startedAt: new Date().toISOString(),
        completedAt: null,
      })
    }
    const startMs = startAtMs ?? (resume ? progress.positionMs : 0)

    this.content = content
    this.graph = graph
    const snapshot = resume ? this.branchSnapshots.get(sessionId) : undefined
    const saved = snapshot ?? (resume && graph ? await branchingRepository.get(sessionId) : undefined)
    const restored = saved && restoreBranch(content, saved, sessionId, Boolean(snapshot))
    const branch = restored || emptyBranchSession()
    if (!this.sessions.has(sessionId)) {
      const session = await listeningRepository.getSession(sessionId)
      if (session) this.sessions.set(sessionId, session)
    }
    if (branch.remember) this.remembered.add(sessionId)
    await this.restoreOrder(sessionId)
    if (options.mode) {
      branch.mode = options.mode
      if (options.mode === 'free') branch.pending = null
    }
    if (startAtMs !== undefined) {
      branch.active = null
      branch.pending = null
      branch.pathCompleted = false
    }
    this.seen = new Set(branch.decisions.map((decision) => decision.forkId))
    this.freeCrossings.clear()
    this.enteredClipAt = undefined
    const current = activeClip(graph, branch.active)
    const positionMs = current && saved ? saved.positionMs : restored && saved && startAtMs === undefined ? saved.originalMs : startMs
    const rate = restored && saved ? saved.rate : this.get().rate
    this.set({
      contentId: content.id,
      sessionId,
      transport: branch.pending ? 'paused' : 'loading',
      pauseReason: branch.pending ? 'decision' : null,
      positionMs,
      originalMs: current && saved ? saved.originalMs : positionMs,
      durationMs: current ? current.clip.media.durationMs : content.audio.durationMs,
      boundEndMs: current ? current.clip.endMs : boundEndMs,
      branch,
      rate,
    })
    if (play) this.setMedia(current?.clip.media ?? content.audio, positionMs, current ? 'clip' : 'original')
    if (play && !branch.pending && !branch.pathCompleted) this.tryPlay()
  }

  async play() {
    const a = this.audio
    if (!a || !canPlayContent(this.content ?? undefined)) return
    const request = ++this.playRequest
    const branch = this.get().branch
    if (branch.pending || branch.pathCompleted || branch.unavailable) return
    const clip = activeClip(this.graph, branch.active)?.clip
    if (branch.active && (!clip || !this.content || !resolveClipSource(this.content, clip))) {
      this.markUnavailable()
      return
    }
    await this.refreshBalance()
    if (a !== this.audio || request !== this.playRequest) return
    if (this.quotaExhausted()) {
      this.set({ transport: 'paused', pauseReason: 'quota' })
      return
    }
    if (a.ended) a.currentTime = 0
    try {
      await a.play()
    } catch (error) {
      if (a !== this.audio || request !== this.playRequest) return
      // NotAllowedError = browser blocked autoplay; the user can press play again.
      if ((error as DOMException).name === 'NotAllowedError') this.set({ transport: 'paused', pauseReason: 'user' })
      else if ((error as DOMException).name !== 'AbortError') this.set({ transport: 'error' })
    }
  }

  pause(reason: PauseReason = 'user') {
    this.playRequest++
    if (reason === 'context-switch') {
      this.suspendDecision()
      if (this.get().branch.pending) this.saveCheckpoint()
    }
    if (!this.audio) return
    if (this.audio.paused) {
      if (!this.get().branch.pending && this.get().transport === 'loading') this.set({ transport: 'paused', pauseReason: reason })
      return
    }
    this.stopCounting()
    this.set({ pauseReason: reason })
    this.audio.pause()
  }

  toggle() {
    if (!this.audio) return
    if (this.get().branch.pending) {
      this.resumeDecision()
      return
    }
    if (this.audio.paused) {
      if (this.get().pauseReason === 'segment-end') this.set({ boundEndMs: null })
      const replay = (this.audio.ended || this.get().transport === 'ended' || this.get().branch.pathCompleted) && this.content
      const result = replay ? this.start(replay, { fromStart: true }) : this.play()
      void result.catch(() => this.set({ transport: 'error' }))
    } else this.pause('user')
  }

  seek(ms: number) {
    const a = this.audio
    if (!a || this.get().branch.pending || this.get().branch.pathCompleted) return
    const current = activeClip(this.graph, this.get().branch.active)
    const durationMs = this.get().durationMs
    const target = Math.min(Math.max(current?.clip.startMs ?? 0, ms), current ? current.clip.endMs - 1 : durationMs)
    this.stopCounting() // close the interval at the OLD position: the jump is not listening
    this.enteredClipAt = undefined
    this.setPosition(target)
    this.set({ boundEndMs: current?.clip.endMs ?? null })
    if (!current && durationMs > 0 && target >= durationMs) {
      this.playRequest++
      a.pause()
      this.set({ transport: 'ended', pauseReason: null })
      a.currentTime = target / 1000
      this.saveCheckpoint()
      return
    }
    if (this.get().transport === 'ended') this.set({ transport: 'paused', pauseReason: 'user' })
    a.currentTime = target / 1000
  }

  skip(direction: 1 | -1) {
    this.seek(this.mediaMs() + direction * SKIP_MS)
  }

  setRate(rate: number) {
    if (!PLAYBACK_RATES.some((value) => value === rate)) return
    this.set({ rate })
    if (this.audio) this.audio.playbackRate = rate
    this.scheduleSegmentEnd()
    this.saveCheckpoint()
  }

  setMode(mode: ListeningMode) {
    const branch = this.get().branch
    if (branch.mode === mode || !supportsInteractive(this.content)) return
    if (branch.pending && mode === 'free') {
      this.resolveDecision(branch.pending.id, 'continue', 'mode-switch')
      return
    }
    const active = branch.active
    const path = activeClip(this.graph, active)?.option.path
    this.set({ branch: { ...branch, mode, active: active && {
      ...active, returnAfterClip: !active.deferredId && mode === 'free' && path?.kind === 'return',
    } } })
    this.scheduleSegmentEnd()
    this.saveCheckpoint()
  }

  rememberPath(remember: boolean) {
    const { branch, sessionId } = this.get()
    if (!this.graph || !sessionId) return
    this.stopCounting()
    this.set({ branch: { ...branch, remember } })
    if (remember) {
      this.remembered.add(sessionId)
      this.saveCheckpoint()
    } else {
      this.remembered.delete(sessionId)
      void this.queueCheckpoint(() => branchingRepository.remove(sessionId).then(() => undefined)).catch(() => this.set({ progressUnavailable: true }))
    }
    if (this.audio && !this.audio.paused && !this.audio.seeking) this.openInterval()
  }

  allowAutomaticDefer(autoDefer: boolean) {
    const { branch } = this.get()
    if (this.graph) this.set({ branch: { ...branch, autoDefer } })
  }

  private clearDecisionTimer() {
    window.clearInterval(this.decisionTimer)
    this.deadline = undefined
  }

  private runDecisionTimer() {
    const pending = this.get().branch.pending
    if (!pending || pending.suspended || pending.remainingMs === null) return
    this.clearDecisionTimer()
    this.deadline = performance.now() + pending.remainingMs
    this.decisionTimer = window.setInterval(() => {
      const current = this.get().branch
      if (current.pending?.id !== pending.id || this.deadline === undefined) {
        this.clearDecisionTimer()
        return
      }
      const remainingMs = Math.max(0, this.deadline - performance.now())
      if (remainingMs <= 0) this.resolveDecision(pending.id, 'continue', 'timeout')
      else if (Math.ceil(remainingMs / 1000) !== Math.ceil((current.pending.remainingMs ?? 0) / 1000)) {
        this.set({ branch: { ...current, pending: { ...current.pending, remainingMs } } })
      }
    }, 100)
  }

  private suspendDecision() {
    const { branch } = this.get()
    if (!branch.pending || branch.pending.suspended) return
    const remainingMs = this.deadline === undefined ? branch.pending.remainingMs : Math.max(0, this.deadline - performance.now())
    this.clearDecisionTimer()
    this.set({ branch: { ...branch, pending: { ...branch.pending, remainingMs, suspended: true } } })
  }

  resumeDecision() {
    const { branch } = this.get()
    if (!branch.pending?.suspended) return
    this.set({ branch: { ...branch, pending: { ...branch.pending, suspended: false } } })
    this.runDecisionTimer()
    this.saveCheckpoint()
  }

  resolveDecision(encounterId: string, choice: ForkChoice, reason: ForkDecision['reason'] = 'manual') {
    const { branch, sessionId } = this.get()
    if (branch.pending?.id !== encounterId || !this.content || !sessionId) return
    const fork = this.graph?.forks.find((item) => item.id === branch.pending?.forkId)
    if (!fork) {
      this.markUnavailable()
      return
    }
    const next = resolveFork(branch, fork, encounterId, choice, reason)
    if (next === branch) return
    this.set({ branch: next, pauseReason: reason === 'mode-switch' ? 'user' : null })
    this.clearDecisionTimer()
    this.log('decision', next.decisions.at(-1))
    if (choice === 'defer' && reason === 'manual') this.defer(fork, sessionId, 'explicit')
    else if (branch.autoDefer && fork.autoDefer !== false && reason === 'timeout') this.defer(fork, sessionId, 'automatic', next.active?.optionId)
    if (next.active) this.loadBranch(next.active)
    else if (reason !== 'mode-switch') this.tryPlay()
    this.saveCheckpoint()
  }

  private queueDeferred(work: () => Promise<void>) {
    const saved = this.deferredWrites.then(work)
    this.deferredWrites = saved.catch(() => this.set({ progressUnavailable: true }))
    return saved
  }

  private defer(fork: ForkPoint, sessionId: string, origin: 'explicit' | 'automatic', exclude?: string) {
    const content = this.content
    if (!content) return
    void this.queueDeferred(async () => {
      await deferredRepository.defer(content, fork, sessionId, origin, exclude)
      this.set((state) => ({ deferredRevision: state.deferredRevision + 1 }))
    })
  }

  async dismissDeferred(id: string) {
    await this.queueDeferred(async () => {
      await deferredRepository.dismiss(id)
      this.set((state) => ({ deferredRevision: state.deferredRevision + 1 }))
    })
  }

  async restoreDeferred(id: string) {
    let restored = false
    await this.queueDeferred(async () => {
      restored = await deferredRepository.restore(id)
      if (restored) this.set((state) => ({ deferredRevision: state.deferredRevision + 1 }))
    })
    return restored
  }

  startDeferred(id: string, optionId: string) {
    const start = this.startQueue.then(async () => {
      await this.deferredWrites
      const record = await deferredRepository.get(id)
      const content = catalogRepository.getContent(record?.contentId)
      const graph = getBranchGraph(content)
      const fork = graph?.forks.find((item) => item.id === record?.forkId)
      const progress = record?.options.find((item) => item.optionId === optionId)
      if (!record || record.dismissed || !content || graph?.versionId !== record.versionId || !fork || !progress) return false
      const active = { forkId: fork.id, optionId, clipIndex: progress.status === 'completed' ? 0 : progress.clipIndex, returnAfterClip: false, deferredId: id }
      const current = activeClip(graph, active)
      if (!current || current.option.deferEligible === false) return false
      await this.loadAndPlay(content, { fromStart: true }, false)
      const sessionId = this.get().sessionId
      const session = sessionId && this.sessions.get(sessionId)
      if (!session) return false
      const exploration = { ...session, exploration: { recordId: id, optionId, originSessionId: record.originSessionId } }
      this.sessions.set(session.id, exploration)
      if (this.mayRemember(session.id)) {
        try {
          await listeningRepository.saveSession(exploration)
        } catch {
          this.set({ progressUnavailable: true })
        }
      }
      const position = progress.status === 'completed' ? null : progress.positionMs
      this.loadBranch(active, position ?? undefined)
      return true
    })
    this.startQueue = start.then(() => undefined, () => undefined)
    return start
  }

  private loadBranch(active: ActiveBranch, position?: number) {
    const current = activeClip(this.graph, active)
    const source = this.content && current && resolveClipSource(this.content, current.clip)
    if (!current || !source) {
      this.markUnavailable()
      return
    }
    this.stopCounting()
    this.audio?.pause()
    const { clip } = current
    const positionMs = Math.min(clip.endMs - 1, Math.max(clip.startMs, position ?? clip.startMs))
    this.enteredClipAt = positionMs
    this.set({
      branch: { ...this.get().branch, active, pathCompleted: false },
      positionMs, durationMs: clip.media.durationMs, boundEndMs: clip.endMs, transport: 'loading', pauseReason: null,
    })
    this.setMedia(source.media, positionMs, 'clip')
    this.tryPlay()
  }

  private loadOriginal(atMs: number, resume: boolean, entering: 'original' | 'return' = 'return') {
    const content = this.content
    if (!canPlayContent(content ?? undefined) || !content?.audio) {
      this.markUnavailable()
      return
    }
    this.stopCounting()
    this.audio?.pause()
    this.enteredClipAt = undefined
    this.set({
      branch: { ...this.get().branch, active: null, pathCompleted: false, unavailable: false },
      positionMs: atMs, originalMs: atMs, durationMs: content.audio.durationMs,
      boundEndMs: null, transport: resume ? 'loading' : 'paused', pauseReason: resume ? null : 'user',
    })
    this.setMedia(content.audio, atMs, entering)
    if (resume) this.tryPlay()
  }

  returnToOriginal() {
    const { branch } = this.get()
    const path = activeClip(this.graph, branch.active)?.option.path
    if (!path || path.kind !== 'return' || branch.active?.deferredId) return
    this.loadOriginal(path.returnAtMs, this.audio?.paused === false)
    this.saveCheckpoint()
  }

  recoverOriginal() {
    const { branch, originalMs } = this.get()
    if (!branch.unavailable) return
    const path = activeClip(this.graph, branch.active)?.option.path
    if (branch.active?.deferredId) {
      this.set({ branch: { ...branch, pathCompleted: true }, transport: 'ended' })
      return
    }
    this.loadOriginal(path?.kind === 'return' ? path.returnAtMs : originalMs, false)
    this.saveCheckpoint()
  }

  private tryPlay() {
    void this.play().catch(() => this.set({ transport: 'error' }))
  }

  private markUnavailable() {
    if (this.get().branch.unavailable) return
    this.playRequest++
    this.clearDecisionTimer()
    this.stopCounting()
    this.audio?.pause()
    this.set({ branch: { ...this.get().branch, pending: null, unavailable: true }, transport: 'error' })
    this.log('unavailable')
    this.saveCheckpoint()
  }

  // ---------- tracking ----------

  private openInterval(atMs = this.enteredClipAt ?? this.mediaMs()) {
    if (this.open) return
    this.enteredClipAt = undefined
    const now = performance.now()
    const sessionId = this.get().sessionId
    this.open = { startMs: atMs, wallStart: now, consent: Boolean(sessionId && this.mayRemember(sessionId)) }
    this.lastMediaMs = atMs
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
  private stopCounting(endMs = this.mediaMs(), advance = false) {
    window.clearTimeout(this.segmentTimer)
    if (!this.open) return
    this.countUsage()
    const { boundEndMs } = this.get()
    if (boundEndMs !== null) endMs = Math.min(endMs, boundEndMs)
    const { startMs, wallStart, consent } = this.open
    this.open = null
    const { sessionId, contentId, branch } = this.get()
    if (sessionId && contentId && this.content?.audio && endMs > startMs) {
      const current = activeClip(this.graph, branch.active)
      const identity = current ? clipIdentity(this.content, current.clip) : {
        contentId, versionId: this.content.versionId, mediaId: this.content.audio.id,
      }
      const interval: ListeningInterval = {
        sessionId,
        ...identity,
        order: ++this.order,
        visit: this.visit,
        startMs,
        endMs,
        wallMs: Math.round(performance.now() - wallStart),
        recordedAt: new Date().toISOString(),
        ...(current ? { branch: { forkId: current.fork.id, optionId: current.option.id, clipId: current.clip.id, assetId: current.clip.media.id } } : {}),
      }
      if (current && branch.active?.deferredId) {
        const { deferredId, clipIndex } = branch.active
        void this.queueDeferred(async () => {
          await deferredRepository.record(deferredId, current.option, clipIndex, interval, advance)
          this.set((state) => ({ deferredRevision: state.deferredRevision + 1 }))
        })
      }
      const intervals = this.intervals.get(sessionId) ?? []
      intervals.push(interval)
      this.intervals.set(sessionId, intervals)
      if (consent) this.persistLearning(sessionId, () => listeningRepository.addInterval(interval).then(() => undefined), Boolean(current))
    }
  }

  private tick() {
    const position = this.mediaMs()
    if (this.audio?.seeking) return
    if (this.get().branch.pending || this.get().branch.pathCompleted) return
    if (this.open && (this.observeFork(position) || this.finishSegmentIfReached(position))) return
    this.setPosition(position)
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
      this.openInterval(position)
      this.saveCheckpoint()
    }
  }

  /** Examines a continuous played range only. New intervals reset the cursor after seeking. */
  private observeFork(position: number) {
    const { branch, sessionId, boundEndMs } = this.get()
    const from = this.lastMediaMs
    this.lastMediaMs = position
    if (!this.graph || !sessionId || branch.active || boundEndMs !== null) return false
    if (branch.mode === 'free') {
      if (branch.autoDefer) {
        for (const fork of crossedForks(this.graph, from, position, this.freeCrossings)) {
          this.freeCrossings.add(fork.id)
          if (fork.autoDefer !== false) this.defer(fork, sessionId, 'automatic')
        }
      }
      return false
    }
    const [fork] = crossedForks(this.graph, from, position, this.seen)
    if (!fork) return false
    const next = encounterFork(branch, fork, sessionId, usePreferences.getState().decisionSeconds)
    if (next === branch) return false
    this.seen.add(fork.id)
    this.stopCounting(fork.atMs)
    this.pause('decision')
    this.set({ branch: next, transport: 'paused', pauseReason: 'decision', originalMs: fork.atMs, positionMs: fork.atMs })
    this.log('encounter')
    if (this.audio) this.audio.currentTime = fork.atMs / 1000
    this.runDecisionTimer()
    this.saveCheckpoint()
    return true
  }

  private scheduleSegmentEnd() {
    window.clearTimeout(this.segmentTimer)
    const { boundEndMs, rate, branch } = this.get()
    if (!this.open || !this.audio || this.audio.paused) return
    const upcoming = branch.mode === 'interactive' && !branch.active && boundEndMs === null && this.graph
      ? crossedForks(this.graph, this.lastMediaMs, Infinity, this.seen)[0]?.atMs : undefined
    const target = boundEndMs ?? upcoming
    const quotaDelay = Math.max(0, FREE_DAILY_ALLOWANCE_MS - this.totalUsage())
    const mediaDelay = target === undefined ? Infinity : (target - this.mediaMs()) / rate
    this.segmentTimer = window.setTimeout(() => {
      this.tick()
      this.scheduleSegmentEnd()
    }, Math.max(16, Math.min(mediaDelay, quotaDelay)))
  }

  private finishSegmentIfReached(position: number) {
    const a = this.audio
    const { boundEndMs } = this.get()
    if (!a || a.paused || boundEndMs === null || position < boundEndMs) return false
    if (this.get().branch.active) {
      this.completeBranchClip()
      return true
    }
    this.stopCounting(boundEndMs)
    this.pause('segment-end')
    this.setPosition(boundEndMs)
    a.currentTime = boundEndMs / 1000
    return true
  }

  private completeBranchClip() {
    const { branch, boundEndMs } = this.get()
    const outcome = afterClip(this.graph, branch.active)
    this.stopCounting(Math.min(boundEndMs ?? Infinity, this.mediaMs()), true)
    if (outcome.kind === 'next') this.loadBranch(outcome.active)
    else if (outcome.kind === 'return') this.loadOriginal(outcome.atMs, true)
    else if (outcome.kind === 'end') {
      const a = this.audio
      a?.pause()
      if (a && boundEndMs !== null) a.currentTime = boundEndMs / 1000
      this.set({ branch: { ...branch, pathCompleted: true }, transport: 'ended', positionMs: boundEndMs ?? this.mediaMs() })
      this.log(branch.active?.deferredId ? 'deferred-end' : 'divergent-end')
    } else this.markUnavailable()
    this.saveCheckpoint()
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

  private mayRemember(sessionId: string) {
    return usePreferences.getState().listeningHistory || this.remembered.has(sessionId)
  }

  private persistLearning(sessionId: string, save: () => Promise<void>, pathEvidence = false) {
    const permitted = () => pathEvidence ? this.remembered.has(sessionId) : this.mayRemember(sessionId)
    if (!permitted()) return
    const session = this.sessions.get(sessionId)
    void this.queueCheckpoint(async () => {
      if (!permitted()) return
      if (session) await listeningRepository.saveSession(session)
      await save()
    }).catch(() => this.set({ progressUnavailable: true }))
  }

  private log(kind: LearningEvent['kind'], decision?: ForkDecision) {
    const { sessionId, branch, originalMs, positionMs } = this.get()
    const origin = this.content
    if (!sessionId || !origin?.audio) return
    const current = kind === 'decision' ? undefined : activeClip(this.graph, branch.active)
    const identity = current ? clipIdentity(origin, current.clip) : {
      contentId: origin.id, versionId: origin.versionId, mediaId: origin.audio.id,
    }
    const event: LearningEvent = {
      ...identity, sessionId, kind, order: ++this.order, at: new Date().toISOString(),
      positionMs: current ? positionMs : originalMs,
      forkId: current?.fork.id ?? decision?.forkId ?? branch.pending?.forkId,
      optionId: current?.option.id, clipId: current?.clip.id, decision,
    }
    const events = this.events.get(sessionId) ?? []
    events.push(event)
    this.events.set(sessionId, events)
    this.persistLearning(sessionId, () => listeningRepository.saveEvent(event).then(() => undefined),
      kind !== 'original' && kind !== 'original-end')
    return event.order
  }

  private beginVisit() {
    this.visit ??= this.log(this.entering)
  }

  private async restoreOrder(sessionId: string) {
    const evidence = await this.summaryEvidence(sessionId)
    this.order = Math.max(0, evidence?.events.at(-1)?.order ?? 0, evidence?.intervals.at(-1)?.order ?? 0)
  }

  async getProgress(content: Content) {
    const live = this.progress.get(content.id)
    if (live && this.sessions.get(live.sessionId)?.versionId === content.versionId) return live
    const saved = await listeningRepository.getProgressForVersion(content.id, content.versionId)
    if (saved && (this.mayRemember(saved.sessionId) || (await branchingRepository.get(saved.sessionId))?.branch.remember)) return saved
  }

  async listProgress() {
    const items = [...new Map([...(await listeningRepository.listProgress()).map((item) => [item.contentId, item] as const), ...this.progress]).values()]
    const visible = await Promise.all(items.map((item) => {
      const content = catalogRepository.getContent(item.contentId)
      return content ? this.getProgress(content) : undefined
    }))
    return visible.filter((item) => item !== undefined)
  }

  async listLearningSessions() {
    const savedIds = usePreferences.getState().listeningHistory
      ? (await listeningRepository.listSessions()).map((session) => session.id)
      : (await branchingRepository.list()).filter((checkpoint) => checkpoint.branch.remember).map((checkpoint) => checkpoint.sessionId)
    const ids = new Set([...this.sessions.keys(), ...savedIds])
    const sessions = await Promise.all([...ids].map((id) => this.summaryEvidence(id)))
    return sessions.filter((item) => item !== undefined)
  }

  async summaryEvidence(sessionId: string): Promise<SessionEvidence | undefined> {
    const persistent = this.mayRemember(sessionId) || Boolean((await branchingRepository.get(sessionId).catch(() => undefined))?.branch.remember)
    const session = this.sessions.get(sessionId) ?? (persistent ? await listeningRepository.getSession(sessionId) : undefined)
    if (!session) return undefined
    const [storedIntervals, storedEvents] = persistent
      ? await Promise.all([listeningRepository.getIntervals(sessionId), listeningRepository.getEvents(sessionId)])
      : [[], []]
    const intervals = this.intervals.get(sessionId) ?? []
    const events = this.events.get(sessionId) ?? []
    const combined = new Map([...storedIntervals, ...intervals].map((item, index) =>
      [item.order !== undefined ? `order:${item.order}` : `legacy:${item.id ?? index}`, item]))
    const normalized = [...combined.values()].map((item) => !item.versionId && !item.branch && item.contentId === session.contentId
      ? { ...item, versionId: session.versionId, mediaId: catalogRepository.getContent(item.contentId)?.versionId === session.versionId
        ? catalogRepository.getContent(item.contentId)?.audio?.id : undefined } : item)
    const combinedEvents = new Map([...storedEvents, ...events].map((item) => [item.order, item]))
    return { session, intervals: normalized.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
      events: [...combinedEvents.values()].sort((a, b) => a.order - b.order) }
  }

  private queueCheckpoint(work: () => Promise<void>) {
    const save = this.checkpointQueue.then(work)
    this.checkpointQueue = save.catch(() => {})
    return save
  }

  /** Saves resume position and usage. `completed` marks the session finished. */
  private checkpoint() {
    const { contentId, sessionId, positionMs, originalMs, durationMs, transport, rate, branch } = this.get()
    const balance = this.balance
    const completed = transport === 'ended' && !branch.active && !branch.pathCompleted
    const updatedAt = new Date().toISOString()
    const versionId = this.content?.versionId
    const originalDuration = this.content?.audio?.durationMs ?? durationMs
    const deadline = this.deadline
    const pending = branch.pending && deadline !== undefined
      ? { ...branch.pending, remainingMs: Math.max(0, deadline - performance.now()) }
      : branch.pending
    const session = sessionId ? this.sessions.get(sessionId) : undefined
    const updated = session ? { ...session, mode: branch.mode, completedAt: completed ? updatedAt : session.completedAt } : undefined
    if (updated) this.sessions.set(updated.id, updated)
    const progress = contentId && sessionId && !session?.exploration && !branch.active?.deferredId
      ? { contentId, sessionId, positionMs: originalMs, durationMs: originalDuration, completed, updatedAt, rate } : undefined
    if (progress) this.progress.set(progress.contentId, progress)
    const snapshot = progress && versionId && this.graph ? {
      contentId: progress.contentId, versionId, sessionId: progress.sessionId, originalMs,
      positionMs, rate, branch: { ...branch, pending, autoDefer: false },
    } : undefined
    if (snapshot) this.branchSnapshots.set(snapshot.sessionId, snapshot)
    this.set((state) => ({ progressRevision: state.progressRevision + 1 }))
    return this.queueCheckpoint(async () => {
      await this.flushUsage(balance)
      if (!contentId || !sessionId || !this.mayRemember(sessionId)) return
      if (updated) await listeningRepository.saveSession(updated)
      if (progress) await listeningRepository.saveProgress(progress)
      if (snapshot && branch.remember && this.remembered.has(sessionId)) {
        await branchingRepository.save(snapshot)
      }
    })
  }
}

export const audioEngine = new AudioEngine()

/** Off-screen home of the <video> element while no page is showing it — it keeps playing there. */
export function mediaHost() {
  let host = document.getElementById('mf-media-host')
  if (!host) {
    host = document.createElement('div')
    host.id = 'mf-media-host'
    host.setAttribute('aria-hidden', 'true')
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'
    document.body.appendChild(host)
  }
  return host
}

function createVideoElement() {
  const video = document.createElement('video')
  video.playsInline = true
  video.preload = 'metadata'
  mediaHost().appendChild(video)
  return video
}
