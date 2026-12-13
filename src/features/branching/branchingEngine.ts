import { canPlayContent, type Bilingual, type Content, type MediaAsset } from '@/types/media'
import type { BranchCheckpoint, BranchClip, BranchGraph, BranchSession, DecisionSeconds, ForkChoice, ForkDecision, ForkPoint } from '@/types/branching'
import { PLAYBACK_RATES } from '@/features/player/listeningMath'

export const emptyBranchSession = (): BranchSession => ({
  mode: 'free',
  pending: null,
  decisions: [],
  active: null,
  pathCompleted: false,
  unavailable: false,
  remember: false,
  autoDefer: false,
})

function hasText(value: Bilingual) {
  return Boolean(value.ar.trim() && value.en.trim())
}

function authorized(media: MediaAsset) {
  const license = media.license
  return media.kind === 'licensed' && Boolean(media.id && media.url && Number.isSafeInteger(media.durationMs) && media.durationMs > 0 &&
    license.name && license.url && license.sourceTitle && license.sourceUrl && hasText(license.author))
}

export function availableClip(clip: BranchClip) {
  return !clip.restricted && authorized(clip.media) && Number.isSafeInteger(clip.startMs) && Number.isSafeInteger(clip.endMs) &&
    clip.startMs >= 0 && clip.endMs > clip.startMs && clip.endMs <= clip.media.durationMs
}

/** The supported authored topology is forward original playback with linear branch clips. */
export function validateGraph(content: Content, graph: BranchGraph): string[] {
  if (!canPlayContent(content) || !authorized(content.audio) || graph.contentId !== content.id ||
      graph.versionId !== content.versionId || !graph.forks.length) return ['content']
  const errors: string[] = []
  const ids = new Set<string>()
  const times = new Set<number>()
  for (const fork of graph.forks) {
    if (!fork.id || ids.has(fork.id) || times.has(fork.atMs)) errors.push('duplicate-fork')
    ids.add(fork.id)
    times.add(fork.atMs)
    const segment = content.segments.find((item) => item.id === fork.segmentId && item.contentId === content.id)
    if (!segment || !Number.isSafeInteger(segment.startMs) || !Number.isSafeInteger(segment.endMs) ||
        segment.startMs < 0 || segment.endMs <= segment.startMs || segment.endMs > content.audio.durationMs ||
        !Number.isSafeInteger(fork.atMs) || fork.atMs <= 0 || fork.atMs >= content.audio.durationMs ||
        fork.atMs < segment.startMs || fork.atMs > segment.endMs || !hasText(fork.context)) errors.push('fork-position')
    if (fork.options.length < 2 || fork.options.length > 3) errors.push('options')
    const fallback = fork.defaultChoice
    if (fallback !== 'continue' && (!fallback || !fork.options.some((option) => option.id === fallback.optionId))) errors.push('default')
    for (const option of fork.options) {
      if (!option.id || ids.has(option.id) || !hasText(option.title) || !hasText(option.purpose)) errors.push('option')
      ids.add(option.id)
      const path = option.path
      if (!path.clips.length) errors.push('empty-path')
      for (const clip of path.clips) {
        if (!clip.id || ids.has(clip.id) || !hasText(clip.title)) errors.push('repeated-clip')
        ids.add(clip.id)
        if (!availableClip(clip)) errors.push('clip-media')
      }
      if (path.kind === 'return') {
        if (!Number.isSafeInteger(path.returnAtMs) || path.returnAtMs < fork.atMs || path.returnAtMs >= content.audio.durationMs) errors.push('return-anchor')
      } else if (path.kind !== 'divergent') errors.push('endpoint')
    }
  }
  return errors
}

export function getBranchGraph(content: Content | undefined): BranchGraph | undefined {
  const graph = content?.branchGraph
  if (!content || !graph) return
  try {
    if (!validateGraph(content, graph).length) return graph
  } catch {
    // A malformed imported graph must leave original listening available.
  }
}

export function crossedForks(graph: BranchGraph, fromMs: number, toMs: number, seen: ReadonlySet<string>) {
  return graph.forks.filter((fork) => fork.atMs > fromMs && fork.atMs <= toMs && !seen.has(fork.id)).toSorted((a, b) => a.atMs - b.atMs)
}

export function encounterFork(state: BranchSession, fork: ForkPoint, sessionId: string, seconds: DecisionSeconds): BranchSession {
  if (state.mode !== 'interactive' || state.pending || state.active || state.pathCompleted) return state
  const id = JSON.stringify([sessionId, fork.id])
  if (state.decisions.some((decision) => decision.encounterId === id)) return state
  return { ...state, pending: { id, forkId: fork.id, remainingMs: seconds === null ? null : seconds * 1000, suspended: false } }
}

/** Synchronous compare-and-resolve. The receiver must publish this state before async work. */
export function resolveFork(state: BranchSession, fork: ForkPoint, encounterId: string, choice: ForkChoice, reason: ForkDecision['reason']): BranchSession {
  if (state.pending?.id !== encounterId || state.pending.forkId !== fork.id) return state
  const resolved = reason === 'timeout' ? fork.defaultChoice : reason === 'mode-switch' ? 'continue' : choice
  if (resolved === 'defer' && !fork.options.some((option) => option.deferEligible !== false)) return state
  const option = typeof resolved === 'object' ? fork.options.find((item) => item.id === resolved.optionId) : undefined
  if (typeof resolved === 'object' && (!option || option.path.clips.some((clip) => !availableClip(clip)))) return state
  return {
    ...state,
    mode: reason === 'mode-switch' ? 'free' : state.mode,
    pending: null,
    decisions: [...state.decisions, { encounterId, forkId: fork.id, choice: resolved, reason }],
    active: option ? { forkId: fork.id, optionId: option.id, clipIndex: 0, returnAfterClip: false } : null,
  }
}

export function activeClip(graph: BranchGraph | undefined, active: BranchSession['active']) {
  if (!active) return undefined
  const fork = graph?.forks.find((item) => item.id === active.forkId)
  const option = fork?.options.find((item) => item.id === active.optionId)
  const clip = option?.path.clips[active.clipIndex]
  return fork && option && clip && availableClip(clip) ? { fork, option, clip } : undefined
}

export function afterClip(graph: BranchGraph | undefined, active: BranchSession['active']) {
  const current = activeClip(graph, active)
  if (!active || !current) return { kind: 'unavailable' } as const
  const { path } = current.option
  if (!active.returnAfterClip && active.clipIndex + 1 < path.clips.length) {
    return { kind: 'next', active: { ...active, clipIndex: active.clipIndex + 1 } } as const
  }
  if (!active.deferredId && path.kind === 'return') return { kind: 'return', atMs: path.returnAtMs } as const
  return { kind: 'end' } as const
}

export function restoreBranch(content: Content, checkpoint: BranchCheckpoint, sessionId: string): BranchSession | undefined {
  const graph = getBranchGraph(content)
  if (!graph || checkpoint.contentId !== content.id || checkpoint.versionId !== content.versionId ||
      checkpoint.sessionId !== sessionId || !checkpoint.branch.remember || !PLAYBACK_RATES.some((rate) => rate === checkpoint.rate) ||
      !Number.isFinite(checkpoint.originalMs) || checkpoint.originalMs < 0 || checkpoint.originalMs > (content.audio?.durationMs ?? 0)) return undefined
  const branch = checkpoint.branch
  const current = activeClip(graph, branch.active)
  if (branch.active && (!current || !Number.isFinite(checkpoint.positionMs) || checkpoint.positionMs < current.clip.startMs || checkpoint.positionMs > current.clip.endMs)) return undefined
  const pending = branch.pending
  if (pending && (!graph.forks.some((fork) => fork.id === pending.forkId && pending.id === JSON.stringify([sessionId, fork.id])) ||
      branch.active || branch.mode !== 'interactive' || branch.decisions.some((decision) => decision.encounterId === pending.id) ||
      (pending.remainingMs !== null && (!Number.isFinite(pending.remainingMs) || pending.remainingMs < 0 || pending.remainingMs > 60000)))) return undefined
  return { ...branch, pending: pending && { ...pending, suspended: true }, autoDefer: false }
}
