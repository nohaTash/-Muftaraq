import { IDBFactory } from 'fake-indexeddb'
import { getBranchGraph, validateGraph } from '@/features/branching/branchingEngine'
import { heardCoverage } from '@/features/knowledge/engine'
import { DB_NAME, openDatabase, promisify, resetDatabaseConnection, withStore } from '@/services/db/database'
import { deferredRepository, importLegacyDeferrals } from '@/services/repositories/branchingRepository'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { listeningRepository } from '@/services/repositories/listeningRepository'
import type { KnowledgeIndex } from '@/types/knowledge'
import type { ListeningInterval } from '@/types/listening'
import type { Content } from '@/types/media'
import { branchingFixture, syntheticText } from '../fixtures/branching'
import { vi } from 'vitest'

describe('source identity and evidence', () => {
  it('does not inflate a repeated quarter and does not use another version or an unversioned branch', () => {
    const index: KnowledgeIndex = {
      schema: 1, generatedAt: 'x', episodes: [], relations: [], concepts: [],
      method: { passages: '', embeddings: '', nli: '', thresholds: {}, reviewStatus: '' },
      passages: [{ id: 'p', contentId: 'fixture', versionId: 'v1', startMs: 0, endMs: 4000,
        text: 'test', cues: [], conceptIds: [], needsReview: true }],
    }
    const interval: ListeningInterval = { sessionId: 's', contentId: 'fixture', versionId: 'v1', mediaId: 'm',
      startMs: 0, endMs: 1000, recordedAt: 'x', wallMs: 500 }
    const branch = { forkId: 'f', optionId: 'o', clipId: 'c', assetId: 'm' }
    expect(heardCoverage(index, [interval, { ...interval, branch }, { ...interval, versionId: 'v2', endMs: 4000 }]).get('p')).toBe(.25)
    expect(heardCoverage(index, [{ ...interval, versionId: undefined, mediaId: undefined, branch }]).has('p')).toBe(false)
  })

  it('rejects a clip from an unknown version or unavailable asset', () => {
    const { content, graph } = branchingFixture()
    const target: Content = { ...content, id: 'target', versionId: 'target-v1', audio: graph.forks[0].options[0].path.clips[0].media }
    const copy = structuredClone(graph)
    copy.forks[0].options[0].path.clips[0].source = { contentId: target.id, versionId: target.versionId, mediaId: target.audio!.id }
    const find = () => target
    expect(validateGraph(content, copy, find)).toEqual([])
    expect(validateGraph(content, copy, () => ({ ...target, versionId: 'target-v2' }))).toContain('clip-media')
    expect(validateGraph(content, copy, () => ({ ...target, audio: { ...target.audio!, available: false } }))).toContain('clip-media')
  })
})

describe('IndexedDB v6 upgrade', () => {
  beforeEach(() => {
    resetDatabaseConnection()
    globalThis.indexedDB = new IDBFactory()
  })

  for (const version of [2, 5]) it(`preserves representative v${version} records while adding the learning event store`, async () => {
    const request = indexedDB.open(DB_NAME, version)
    request.onupgradeneeded = () => {
      const db = request.result
      db.createObjectStore('sessions', { keyPath: 'id' }).put({ id: 's', contentId: 'A', versionId: 'v1' })
      const intervals = db.createObjectStore('intervals', { keyPath: 'id', autoIncrement: true })
      intervals.createIndex('bySession', 'sessionId')
      intervals.createIndex('byContent', 'contentId')
      intervals.add({ sessionId: 's', contentId: 'A', startMs: 0, endMs: 2000 })
      db.createObjectStore('deferred', { keyPath: 'id' }).put({ id: 'd', contentId: 'A', dismissed: true })
      if (version === 5) {
        db.createObjectStore('savedItems', { keyPath: 'id' }).put({ id: 'saved', note: 'Existing note' })
        db.createObjectStore('transitions', { autoIncrement: true }).add({ fromContentId: 'A', toContentId: 'B' })
      }
    }
    const old = await promisify(request)
    old.close()
    expect((await openDatabase()).version).toBe(6)
    expect(await listeningRepository.getIntervals('s')).toHaveLength(1)
    expect(await deferredRepository.get('d')).toMatchObject({ dismissed: true })
    if (version === 5) {
      expect(await withStore('savedItems', 'readonly', (store) => promisify(store.get('saved')))).toMatchObject({ note: 'Existing note' })
      expect(await withStore('transitions', 'readonly', (store) => promisify(store.getAll()))).toHaveLength(1)
    }
    await listeningRepository.saveEvent({ sessionId: 's', order: 1, kind: 'original', at: 'x', positionMs: 0,
      contentId: 'A', versionId: 'v1', mediaId: 'm' })
    expect(await listeningRepository.getEvents('s')).toHaveLength(1)
  })

  it('imports an earlier deep dive once and preserves the unified dismissal tombstone', async () => {
    const { content } = branchingFixture()
    const other = { ...content, id: 'other' }
    const origin: Content = { ...content, branchGraph: undefined, deepDives: ['legacy-a', 'legacy-b'].map((id) => ({
      id, startMs: 1250, endMs: 2000, topic: syntheticText('موضوع', 'Topic'), reason: syntheticText('سبب', 'Reason'),
      targetContentId: other.id, targetStartMs: 1000,
    })) }
    const find = vi.spyOn(catalogRepository, 'getContent').mockImplementation((id) => id === origin.id ? origin : id === other.id ? other : undefined)
    try {
      const graph = getBranchGraph(origin)
      expect(graph?.forks[0].options.map((option) => option.path.kind)).toEqual(['divergent', 'divergent'])
      await withStore('laterDives', 'readwrite', (store) => promisify(store.put({ id: 'legacy-a', contentId: origin.id, atMs: 1250, savedAt: 'x' })))
      await Promise.all([importLegacyDeferrals(), importLegacyDeferrals()])
      const [record] = await deferredRepository.list()
      expect(record.options.map((option) => option.optionId)).toEqual(['legacy-a'])
      await deferredRepository.dismiss(record.id)
      await importLegacyDeferrals()
      expect(await deferredRepository.list()).toEqual([{ ...record, dismissed: true }])
    } finally {
      find.mockRestore()
    }
  })
})
