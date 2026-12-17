import { coveredMs, mergeIntervals } from '@/features/player/listeningMath'
import { promisify, withStore } from '@/services/db/database'
import type { BranchCheckpoint, DeferredFork, ForkOption, ForkPoint, HeardRange } from '@/types/branching'
import type { Content } from '@/types/media'

export const branchingRepository = {
  get: (sessionId: string) => withStore('branchCheckpoints', 'readonly', (s) => promisify(s.get(sessionId) as IDBRequest<BranchCheckpoint | undefined>)),
  save: (checkpoint: BranchCheckpoint) => withStore('branchCheckpoints', 'readwrite', (s) => promisify(s.put(checkpoint))),
  remove: (sessionId: string) => withStore('branchCheckpoints', 'readwrite', (s) => promisify(s.delete(sessionId))),
}

export const deferredRepository = {
  list: () => withStore('deferred', 'readonly', (s) => promisify(s.getAll() as IDBRequest<DeferredFork[]>)),
  get: (id: string) => withStore('deferred', 'readonly', (s) => promisify(s.get(id) as IDBRequest<DeferredFork | undefined>)),
  async defer(content: Content, fork: ForkPoint, sessionId: string, origin: DeferredFork['origin'], exclude?: string) {
    const id = JSON.stringify([content.id, content.versionId, fork.id])
    const eligible = fork.options.filter((option) => option.deferEligible !== false && option.id !== exclude)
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
  record: (id: string, option: ForkOption, clipIndex: number, range: HeardRange, advance: boolean) =>
    withStore('deferred', 'readwrite', async (s) => {
      const record = await promisify(s.get(id) as IDBRequest<DeferredFork | undefined>)
      const progress = record?.options.find((item) => item.optionId === option.id)
      const clip = option.path.clips[clipIndex]
      if (!record || record.dismissed || !progress || !clip) return
      progress.heard[clip.id] = mergeIntervals([...(progress.heard[clip.id] ?? []), range])
      const finished = advance && clipIndex === option.path.clips.length - 1 &&
        option.path.clips.every((item) => coveredMs(progress.heard[item.id] ?? []) >= item.endMs - item.startMs)
      const nextIndex = advance && clipIndex + 1 < option.path.clips.length ? clipIndex + 1 : clipIndex
      const rewindIncomplete = advance && nextIndex === clipIndex && !finished
      progress.clipIndex = finished ? 0 : rewindIncomplete
        ? Math.max(0, option.path.clips.findIndex((item) => coveredMs(progress.heard[item.id] ?? []) < item.endMs - item.startMs))
        : nextIndex
      progress.positionMs = finished || rewindIncomplete || nextIndex !== clipIndex ? null : range.endMs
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
}

export const laterDiveRepository = {
  list: () => withStore('laterDives', 'readonly', (s) => promisify(s.getAll() as IDBRequest<LaterDive[]>)),
  save: (item: LaterDive) => withStore('laterDives', 'readwrite', (s) => promisify(s.put(item))),
  remove: (id: string) => withStore('laterDives', 'readwrite', (s) => promisify(s.delete(id))),
}

/** The listener went from one episode to another through a "go deeper" fork. Feeds the personal path. */
export interface PathTransition {
  id?: number
  fromContentId: string
  fromMs: number
  toContentId: string
  toMs: number
  diveId: string
  at: string
}

export const transitionRepository = {
  add: (item: Omit<PathTransition, 'id'>) => withStore('transitions', 'readwrite', (s) => promisify(s.add(item))),
  list: () => withStore('transitions', 'readonly', (s) => promisify(s.getAll() as IDBRequest<PathTransition[]>)),
}
