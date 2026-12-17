import { IDBFactory } from 'fake-indexeddb'
import { afterClip, crossedForks, emptyBranchSession, encounterFork, getBranchGraph, resolveFork, restoreBranch, validateGraph } from '@/features/branching/branchingEngine'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { resetDatabaseConnection, DB_NAME } from '@/services/db/database'
import { branchingRepository, deferredRepository } from '@/services/repositories/branchingRepository'
import { DECISION_SECONDS } from '@/types/branching'
import { usePreferences } from '@/stores/preferencesStore'
import { branchingFixture } from '../fixtures/branching'

const interactive = () => ({ ...emptyBranchSession(), mode: 'interactive' as const })

describe('authored branching', () => {
  it('accepts the isolated graph and leaves every normal catalog record without an interactive graph', () => {
    const { content, graph } = branchingFixture()
    expect(getBranchGraph(content)).toBe(graph)
    expect(catalogRepository.listContents().every((record) => !getBranchGraph(record))).toBe(true)
  })

  it('rejects missing defaults, missing options, impossible return cycles, rights restrictions and version mismatches', () => {
    const { content, graph, fork } = branchingFixture()
    const check = (overrides: Partial<typeof fork>) => validateGraph(content, { ...graph, forks: [{ ...fork, ...overrides }] })
    const [option, other] = fork.options
    expect(check({ options: [option] })).toContain('options')
    expect(check({ defaultChoice: { optionId: 'missing' } })).toContain('default')
    expect(check({ options: [{ ...option, path: { kind: 'return', returnAtMs: 50, clips: option.path.clips } }, other] })).toContain('return-anchor')
    expect(check({ options: [{ ...option, path: { ...option.path, clips: [{ ...option.path.clips[0], restricted: true }] } }, other] })).toContain('clip-media')
    expect(check({ atMs: 7000 })).toContain('fork-position')
    expect(check({ options: [{ ...option, path: { ...option.path, clips: [] } }, other] })).toContain('empty-path')
    expect(check({ options: [option, option] })).toEqual(expect.arrayContaining(['option', 'repeated-clip']))
    expect(getBranchGraph({ ...content, versionId: 'elsewhere' })).toBeUndefined()
    expect(validateGraph({ ...content, segments: [{ ...content.segments[0], startMs: -1 }] }, graph)).toContain('fork-position')
    expect(getBranchGraph({ ...content, branchGraph: { ...graph, forks: [{ ...fork, options: null! }] } })).toBeUndefined()
  })

  it('uses continuous intervals and session-specific encounters without interrupting Free', () => {
    const { graph, fork } = branchingFixture()
    expect(crossedForks(graph, 1000, 1500, new Set())).toEqual([fork])
    expect(crossedForks(graph, 6100, 6600, new Set())).toEqual([graph.forks[1]])
    expect(crossedForks(graph, 1000, 1500, new Set([fork.id]))).toEqual([])
    const free = emptyBranchSession()
    expect(encounterFork(free, fork, 'a', 15)).toBe(free)
    const active = encounterFork(interactive(), fork, 'a', 15)
    const resolved = resolveFork(active, fork, active.pending!.id, 'continue', 'manual')
    expect(encounterFork(resolved, fork, 'a', 15)).toBe(resolved)
    expect(encounterFork(resolved, fork, 'b', 15).pending?.id).not.toBe(active.pending?.id)
  })

  it('supports the default, every timer preference and indefinite waiting', () => {
    const { fork } = branchingFixture()
    expect(usePreferences.getState().decisionSeconds).toBe(15)
    for (const value of DECISION_SECONDS) {
      usePreferences.getState().setDecisionSeconds(value)
      expect(encounterFork(interactive(), fork, 'a', usePreferences.getState().decisionSeconds).pending?.remainingMs)
        .toBe(value === null ? null : value * 1000)
    }
    usePreferences.getState().setDecisionSeconds(15)
  })

  it('lets the first valid decision win and identifies timeout and mode-switch', () => {
    const { graph, fork } = branchingFixture()
    const pending = encounterFork(interactive(), fork, 'a', 5)
    const id = pending.pending!.id
    expect(resolveFork(pending, fork, id, { optionId: 'unknown' }, 'manual')).toBe(pending)
    const chosen = resolveFork(pending, fork, id, { optionId: 'return-a' }, 'manual')
    expect(chosen.decisions).toHaveLength(1)
    expect(resolveFork(chosen, fork, id, 'continue', 'timeout')).toBe(chosen)
    const timed = resolveFork(pending, fork, id, { optionId: 'return-a' }, 'timeout')
    expect(timed.decisions[0]).toMatchObject({ choice: 'continue', reason: 'timeout' })
    expect(resolveFork(timed, fork, id, 'continue', 'manual')).toBe(timed)
    const second = encounterFork(interactive(), graph.forks[1], 'a', 15)
    expect(resolveFork(second, graph.forks[1], second.pending!.id, 'continue', 'timeout').active?.optionId).toBe('return-b')
    expect(resolveFork(pending, fork, id, { optionId: 'return-a' }, 'mode-switch')).toMatchObject({ mode: 'free', active: null })
  })

  it('advances clips, uses an authored anchor, and ends divergent and independent paths', () => {
    const { graph } = branchingFixture()
    const active = { forkId: 'fork-a', optionId: 'return-a', clipIndex: 0, returnAfterClip: false }
    expect(afterClip(graph, active)).toEqual({ kind: 'next', active: { ...active, clipIndex: 1 } })
    expect(afterClip(graph, { ...active, clipIndex: 1 })).toEqual({ kind: 'return', atMs: 3300 })
    expect(afterClip(graph, { ...active, returnAfterClip: true })).toEqual({ kind: 'return', atMs: 3300 })
    expect(afterClip(graph, { ...active, optionId: 'diverge-a' })).toEqual({ kind: 'end' })
    expect(afterClip(graph, { ...active, deferredId: 'local', clipIndex: 1 })).toEqual({ kind: 'end' })
    expect(afterClip(graph, { ...active, clipIndex: 7 })).toEqual({ kind: 'unavailable' })
  })

  it('restores exact versions only and freezes pending time until explicit resume', () => {
    const { content, fork } = branchingFixture()
    const branch = encounterFork({ ...interactive(), remember: true, autoDefer: true }, fork, 'a', 15)
    const checkpoint = { contentId: content.id, versionId: content.versionId, sessionId: 'a', originalMs: fork.atMs, positionMs: fork.atMs, branch, rate: 1.5 }
    expect(restoreBranch(content, checkpoint, 'b')).toBeUndefined()
    expect(restoreBranch(content, { ...checkpoint, versionId: 'old' }, 'a')).toBeUndefined()
    expect(restoreBranch(content, checkpoint, 'a')).toMatchObject({ autoDefer: false, pending: { remainingMs: 15000, suspended: true } })
    expect(restoreBranch(content, { ...checkpoint, branch: { ...branch, remember: false } }, 'a')).toBeUndefined()
  })
})

describe('branching stores', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory()
    resetDatabaseConnection()
  })

  it('deduplicates options even on concurrent requests and respects dismissed tombstones', async () => {
    const { content, fork } = branchingFixture()
    await Promise.all([deferredRepository.defer(content, fork, 'a', 'explicit'), deferredRepository.defer(content, fork, 'b', 'automatic')])
    const [record] = await deferredRepository.list()
    expect(record.options.map((item) => item.optionId)).toEqual(['return-a', 'diverge-a'])
    expect(record.originSessionId).toBe('a')
    await deferredRepository.dismiss(record.id)
    await deferredRepository.defer(content, fork, 'a', 'automatic')
    expect(await deferredRepository.list()).toEqual([{ ...record, dismissed: true }])
  })

  it('restores independent positions and requires heard coverage to mark deferred completion', async () => {
    const { content, fork } = branchingFixture()
    const [first, second] = fork.options
    await deferredRepository.defer(content, fork, 'a', 'explicit')
    const [record] = await deferredRepository.list()
    await deferredRepository.record(record.id, second, 0, { startMs: 5000, endMs: 5600 }, true)
    await deferredRepository.record(record.id, first, 0, { startMs: 0, endMs: 500 }, false)
    expect((await deferredRepository.get(record.id))?.options).toMatchObject([
      { optionId: first.id, positionMs: 500, status: 'partial' },
      { optionId: second.id, positionMs: null, status: 'partial' },
    ])
    await deferredRepository.record(record.id, first, 0, { startMs: 500, endMs: 1450 }, true)
    await deferredRepository.record(record.id, first, 1, { startMs: 2000, endMs: 3150 }, true)
    expect((await deferredRepository.get(record.id))?.options[0].status).toBe('completed')
  })

  it('upgrades the existing database and keeps its checkpoints separate from branch data', async () => {
    const { content } = branchingFixture()
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1)
      request.onupgradeneeded = () => request.result.createObjectStore('progress', { keyPath: 'contentId' }).put({contentId:'legacy'})
      request.onsuccess = () => { request.result.close(); resolve() }
      request.onerror = () => reject(request.error)
    })
    const checkpoint = { sessionId:'a', contentId:content.id, versionId:content.versionId, positionMs:0, originalMs:0, rate:1, branch:interactive() }
    await branchingRepository.save(checkpoint)
    expect(await branchingRepository.get('a')).toEqual(checkpoint)
    await branchingRepository.remove('a')
    expect(await branchingRepository.get('a')).toBeUndefined()
    const request = indexedDB.open(DB_NAME)
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const legacy = db.transaction('progress').objectStore('progress').get('legacy')
    await expect(new Promise((resolve) => { legacy.onsuccess = () => resolve(legacy.result) })).resolves.toEqual({contentId:'legacy'})
    db.close()
  })
})
