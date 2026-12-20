import { canPlayContent, mediaSourceUrl, type Bilingual, type Content, type MediaAsset } from '@/types/media'
import { DECISION_SECONDS, type BranchCheckpoint, type BranchClip, type BranchGraph, type BranchSession, type DecisionSeconds, type ForkChoice, type ForkDecision, type ForkPoint } from '@/types/branching'
import { PLAYBACK_RATES } from '@/features/player/listeningMath'
import { catalogRepository } from '@/services/repositories/catalogRepository'

// The editorial catalog validates its own intra-content graph during module initialization.
function findCatalogContent(id: string | undefined) {
  return catalogRepository.getContent(id)
}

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
  return media.kind === 'licensed' && media.rights !== 'unconfirmed' && Boolean(media.id && mediaSourceUrl(media) && Number.isSafeInteger(media.durationMs) && media.durationMs > 0 &&
    license.name && license.url && license.sourceTitle && license.sourceUrl && hasText(license.author))
}

export function clipIdentity(origin: Content, clip: BranchClip) {
  return clip.source ?? { contentId: origin.id, versionId: origin.versionId, mediaId: clip.media.id }
}

export function resolveClipSource(origin: Content, clip: BranchClip, find = findCatalogContent) {
  const identity = clipIdentity(origin, clip)
  const content = identity.contentId === origin.id ? origin : find(identity.contentId)
  if (!canPlayContent(content) || content.versionId !== identity.versionId || identity.mediaId !== clip.media.id) return
  const media = [content.audio, ...(content.mediaAssets ?? [])].find((asset) => asset.id === identity.mediaId)
  if (!media || !authorized(media) || mediaSourceUrl(media) !== mediaSourceUrl(clip.media) ||
      media.durationMs !== clip.media.durationMs || Boolean(media.video) !== Boolean(clip.media.video)) return
  return { content, media, identity }
}

export function availableClip(clip: BranchClip) {
  return !clip.restricted && authorized(clip.media) && Number.isSafeInteger(clip.startMs) && Number.isSafeInteger(clip.endMs) &&
    clip.startMs >= 0 && clip.endMs > clip.startMs && clip.endMs <= clip.media.durationMs
}

/** The supported authored topology is forward original playback with linear branch clips. */
export function validateGraph(content: Content, graph: BranchGraph, find = findCatalogContent): string[] {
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
    if (fork.contextSegmentId && !content.segments.some((item) => item.id === fork.contextSegmentId && item.contentId === content.id)) {
      errors.push('fork-context')
    }
    if (fork.options.length < 2 || fork.options.length > 3) errors.push('options')
    if (fork.decisionSeconds !== undefined && !DECISION_SECONDS.includes(fork.decisionSeconds)) errors.push('timer')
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
        if (!availableClip(clip) || !resolveClipSource(content, clip, find)) errors.push('clip-media')
      }
      if (path.kind === 'return') {
        if (!Number.isSafeInteger(path.returnAtMs) || path.returnAtMs < fork.atMs || path.returnAtMs >= content.audio.durationMs) errors.push('return-anchor')
      } else if (path.kind !== 'divergent') errors.push('endpoint')
    }
  }
  return errors
}

/** Imports Hanouf's authored links as divergent options on their original anchor. */
function legacyForks(content: Content, find: typeof catalogRepository.getContent): ForkPoint[] {
  const groups = new Map<number, NonNullable<Content['deepDives']>>()
  for (const link of content.deepDives ?? []) {
    if (link.interactive !== false && Number.isSafeInteger(link.endMs) && link.endMs > link.startMs && link.endMs <= (content.audio?.durationMs ?? 0)) {
      groups.set(link.startMs, [...(groups.get(link.startMs) ?? []), link])
    }
  }
  return [...groups].flatMap(([atMs, links]) => {
    const segment = content.segments.find((item) => item.startMs <= atMs && item.endMs > atMs)
    if (!segment || links.length < 2 || links.length > 3) return []
    const options = links.flatMap((link) => {
      const target = find(link.targetContentId)
      if (!canPlayContent(target) || (link.targetVersionId && target.versionId !== link.targetVersionId)) return []
      return [{
        id: link.id, title: target.title, purpose: link.reason,
        path: { kind: 'divergent' as const, clips: [{
          id: `dive-clip:${link.id}`, title: target.title, media: target.audio,
          source: { contentId: target.id, versionId: target.versionId, mediaId: target.audio.id },
          startMs: link.targetStartMs, endMs: target.audio.durationMs,
        }] },
      }]
    })
    if (options.length !== links.length) return []
    const contextSegmentId = links[0].contextSegmentId
    const sharedContext = contextSegmentId && links.every((link) => link.contextSegmentId === contextSegmentId) &&
      content.segments.some((item) => item.id === contextSegmentId && item.contentId === content.id)
    return [{ id: `dive:${atMs}`, atMs, segmentId: segment.id, context: links[0].topic, options, defaultChoice: 'continue', autoDefer: false,
      ...(sharedContext && { contextSegmentId }) }]
  })
}

export function getBranchGraph(content: Content | undefined, find = findCatalogContent): BranchGraph | undefined {
  if (!content) return
  try {
    const authored = content.branchGraph
    if (authored && validateGraph(content, authored, find).length) return
    const legacy = legacyForks(content, find).filter((fork) => !authored?.forks.some((item) => item.atMs === fork.atMs))
    const graph = legacy.length ? { contentId: content.id, versionId: content.versionId, forks: [...(authored?.forks ?? []), ...legacy] } : authored
    if (graph && !validateGraph(content, graph, find).length) return graph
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
  const timer = fork.decisionSeconds === undefined ? seconds : fork.decisionSeconds
  return { ...state, pending: { id, forkId: fork.id, remainingMs: timer === null ? null : timer * 1000, suspended: false } }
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

export function restoreBranch(content: Content, checkpoint: BranchCheckpoint, sessionId: string, inMemory = false): BranchSession | undefined {
  const graph = getBranchGraph(content)
  if (!graph || checkpoint.contentId !== content.id || checkpoint.versionId !== content.versionId ||
      checkpoint.sessionId !== sessionId || (!inMemory && !checkpoint.branch.remember) || !PLAYBACK_RATES.some((rate) => rate === checkpoint.rate) ||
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
