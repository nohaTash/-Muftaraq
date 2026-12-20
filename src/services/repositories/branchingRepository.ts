import { coveredMs, mergeIntervals } from '@/features/player/listeningMath'
import { promisify, withStore } from '@/services/db/database'
import type { BranchCheckpoint, DeferredFork, ForkOption, ForkPoint, HeardRange } from '@/types/branching'
import type { Content } from '@/types/media'
import { catalogRepository } from './catalogRepository'
import { getBranchGraph } from '@/features/branching/branchingEngine'

export const branchingRepository = {
  list: () => withStore('branchCheckpoints', 'readonly', (s) => promisify(s.getAll() as IDBRequest<BranchCheckpoint[]>)),
  get: (sessionId: string) => withStore('branchCheckpoints', 'readonly', (s) => promisify(s.get(sessionId) as IDBRequest<BranchCheckpoint | undefined>)),
  save: (checkpoint: BranchCheckpoint) => withStore('branchCheckpoints', 'readwrite', (s) => promisify(s.put(checkpoint))),
  remove: (sessionId: string) => withStore('branchCheckpoints', 'readwrite', (s) => promisify(s.delete(sessionId))),
}

export const deferredRepository = {
  list: () => withStore('deferred', 'readonly', (s) => promisify(s.getAll() as IDBRequest<DeferredFork[]>)),
  get: (id: string) => withStore('deferred', 'readonly', (s) => promisify(s.get(id) as IDBRequest<DeferredFork | undefined>)),
  async defer(content: Content, fork: ForkPoint, sessionId: string, origin: DeferredFork['origin'], exclude?: string, only?: string) {
    const id = JSON.stringify([content.id, content.versionId, fork.id])
    const eligible = fork.options.filter((option) => option.deferEligible !== false && option.id !== exclude && (!only || option.id === only))
    if (!eligible.length) return
    await withStore('deferred', 'readwrite', async (s) => {
      const existing = await promisify(s.get(id) as IDBRequest<DeferredFork | undefined>)
      if (existing?.dismissed) return
      const record: DeferredFork = existing ?? {
        id, contentId: content.id, versionId: content.versionId, forkId: fork.id,
        originSessionId: sessionId, origin, dismissed: false, options: [],
      }
      for (const option of eligible) {
        if (!record.options.some((item) => item.optionId === option.id)) {
          record.options.push({ optionId: option.id, clipIndex: 0, positionMs: null, heard: {}, status: 'unstarted' })
        }
      }
      await promisify(s.put(record))
    })
  },
  dismiss: (id: string) => withStore('deferred', 'readwrite', async (s) => {
    const record = await promisify(s.get(id) as IDBRequest<DeferredFork | undefined>)
    if (record) await promisify(s.put({ ...record, dismissed: true }))
  }),
  restore: (id: string) => withStore('deferred', 'readwrite', async (s) => {
    const record = await promisify(s.get(id) as IDBRequest<DeferredFork | undefined>)
    if (!record?.dismissed || !record.options?.length) return false
    const graph = getBranchGraph(catalogRepository.getContent(record.contentId))
    const fork = graph?.versionId === record.versionId && graph.forks.find((item) => item.id === record.forkId)
    if (!fork || !record.options.some((item) => fork.options.some((option) => option.id === item.optionId && option.deferEligible !== false))) return false
    await promisify(s.put({ ...record, dismissed: false }))
    return true
  }),
  record: (id: string, option: ForkOption, clipIndex: number, range: HeardRange, advance: boolean) =>
    withStore('deferred', 'readwrite', async (s) => {
      const record = await promisify(s.get(id) as IDBRequest<DeferredFork | undefined>)
      const progress = record?.options.find((item) => item.optionId === option.id)
      const clip = option.path.clips[clipIndex]
      if (!record || record.dismissed || !progress || !clip) return
      const bounded = { startMs: Math.max(clip.startMs, range.startMs), endMs: Math.min(clip.endMs, range.endMs) }
      progress.heard[clip.id] = mergeIntervals([...(progress.heard[clip.id] ?? []), bounded])
      const finished = advance && clipIndex === option.path.clips.length - 1 &&
        option.path.clips.every((item) => coveredMs(progress.heard[item.id] ?? []) >= item.endMs - item.startMs)
      const nextIndex = advance && clipIndex + 1 < option.path.clips.length ? clipIndex + 1 : clipIndex
      const rewindIncomplete = advance && nextIndex === clipIndex && !finished
      progress.clipIndex = finished ? 0 : rewindIncomplete
        ? Math.max(0, option.path.clips.findIndex((item) => coveredMs(progress.heard[item.id] ?? []) < item.endMs - item.startMs))
        : nextIndex
      progress.positionMs = finished || rewindIncomplete || nextIndex !== clipIndex ? null : bounded.endMs
      if (finished) progress.status = 'completed'
      else if (progress.status !== 'completed') progress.status = 'partial'
      await promisify(s.put(record))
    }),
}

/** A "go deeper" link the listener chose to keep for later (the deferred path). */
export interface LaterDive {
  /** The DeepDive id — one record per link. */
  id: string
  /** Episode the fork was on, and where. */
  contentId: string
  atMs: number
  savedAt: string
  dismissed?: boolean
}

/** Retain the original records. Deterministic keys and tombstones make retries safe. */
export async function importLegacyDeferrals() {
  const items = await withStore('laterDives', 'readonly', (s) => promisify(s.getAll() as IDBRequest<LaterDive[]>))
  const unavailable: LaterDive[] = []
  for (const item of items) {
    if (item.dismissed) continue
    const content = catalogRepository.getContent(item.contentId)
    const fork = getBranchGraph(content)?.forks.find((point) => point.atMs === item.atMs &&
      point.id.startsWith('dive:') && point.options.some((option) => option.id === item.id))
    if (content && fork) await deferredRepository.defer(content, fork, '', 'explicit', undefined, item.id)
    else unavailable.push(item)
  }
  return unavailable
}

export function dismissLegacyDeferral(id: string) {
  return withStore('laterDives', 'readwrite', async (store) => {
    const item = await promisify(store.get(id) as IDBRequest<LaterDive | undefined>)
    if (item) await promisify(store.put({ ...item, dismissed: true }))
  })
}
