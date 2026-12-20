import { IDBFactory } from 'fake-indexeddb'
import { DB_NAME, openDatabase, promisify, resetDatabaseConnection, withStore } from '@/services/db/database'
import { knowledgeRepository } from '@/services/repositories/knowledgeRepository'
import { useKnowledgeRevision } from '@/stores/knowledgeRevision'
import type { SavedItem } from '@/types/knowledge'

const issued = '2026-12-11T12:00:00Z'
const note: SavedItem = { id: 'note-a', kind: 'idea', contentId: 'source', versionId: 'v1', mediaId: 'media',
  quote: null, note: 'Original idea', passageId: 'p1', sessionId: null, captureMs: 2123, startMs: 2000, endMs: 2500,
  createdAt: issued, updatedAt: issued, dedupeKey: 'idea:v1:2:original idea' }

beforeEach(() => {
  resetDatabaseConnection()
  globalThis.indexedDB = new IDBFactory()
})

it('changes only note text, modification time and the dedupe text for the original anchor', async () => {
  await knowledgeRepository.save(note)
  const revision = useKnowledgeRevision.getState().revision
  expect(await knowledgeRepository.updateNote(note.id, '  ')).toBe('empty')
  expect(useKnowledgeRevision.getState().revision).toBe(revision)
  expect(await knowledgeRepository.updateNote(note.id, 'New idea')).toBe('saved')
  const [edited] = await knowledgeRepository.listSaved()
  expect(edited).toEqual({ ...note, note: 'New idea', updatedAt: expect.any(String), dedupeKey: 'idea:v1:2:new idea' })
  expect(edited.updatedAt > issued).toBe(true)
  expect(useKnowledgeRevision.getState().revision).toBe(revision + 1)
  expect((await knowledgeRepository.save({ ...edited, id: 'duplicate' })).status).toBe('duplicate')
})

it('preserves a quote during annotation edits and rolls back a rejected transaction', async () => {
  const quote = { ...note, kind: 'quote' as const, quote: 'Source text', dedupeKey: 'quote:v1:cue' }
  await knowledgeRepository.save(quote)
  expect(await knowledgeRepository.updateNote(quote.id, 'An annotation')).toBe('saved')
  expect((await knowledgeRepository.listSaved())[0]).toMatchObject({ quote: 'Source text', note: 'An annotation', dedupeKey: 'quote:v1:cue' })
  await expect(withStore('savedItems', 'readwrite', async (store) => {
    store.delete(quote.id)
    throw new Error('fixture failure')
  })).rejects.toThrow('fixture failure')
  expect(await knowledgeRepository.listSaved()).toHaveLength(1)
})

it('upgrades v6 in place and retains saved identities, discovery and deferred records', async () => {
  const legacy = indexedDB.open(DB_NAME, 6)
  const discovery = { relationId: 'historic-relation', via: 'knowledge', discoveredAt: issued }
  const deferred = { id: 'historic-fork', contentId: note.contentId, versionId: note.versionId, forkId: 'f', dismissed: true,
    options: [{ optionId: 'a', clipIndex: 0, positionMs: 2000, heard: {}, status: 'partial' }] }
  legacy.onupgradeneeded = () => {
    const saved = legacy.result.createObjectStore('savedItems', { keyPath: 'id' })
    saved.createIndex('byDedupe', 'dedupeKey', { unique: true })
    saved.createIndex('byContent', 'contentId')
    saved.put(note)
    legacy.result.createObjectStore('discoveries', { keyPath: 'relationId' }).put(discovery)
    legacy.result.createObjectStore('deferred', { keyPath: 'id' }).put(deferred)
  }
  const db = await promisify(legacy)
  await expect(openDatabase()).rejects.toThrow('another tab')
  db.close()
  expect((await openDatabase()).version).toBe(7)
  expect(await knowledgeRepository.listSaved()).toEqual([note])
  expect(await knowledgeRepository.listDiscoveries()).toEqual([discovery])
  expect(await withStore('deferred', 'readonly', (store) => promisify(store.get(deferred.id)))).toEqual(deferred)
  expect(await knowledgeRepository.listLibraryLabels()).toEqual([])
  expect((await knowledgeRepository.save({ ...note, id: 'duplicate' })).status).toBe('duplicate')
})

it('normalizes names per kind and keeps many-to-many memberships consistent through deletion and undo', async () => {
  await knowledgeRepository.save(note)
  await knowledgeRepository.save({ ...note, id: 'another', dedupeKey: 'another' })
  expect(await Promise.all([knowledgeRepository.createLibraryLabel('collection', 'Research'),
    knowledgeRepository.createLibraryLabel('collection', ' research ')])).toEqual(['saved', 'duplicate'])
  expect(await knowledgeRepository.createLibraryLabel('collection', 'Reading')).toBe('saved')
  expect(await knowledgeRepository.createLibraryLabel('tag', 'أَفكار')).toBe('saved')
  expect(await knowledgeRepository.createLibraryLabel('tag', 'افكار')).toBe('duplicate')
  expect(await knowledgeRepository.createLibraryLabel('tag', 'Research')).toBe('saved')
  const labels = await knowledgeRepository.listLibraryLabels()
  const research = labels.find((item) => item.kind === 'collection' && item.name === 'Research')!
  const reading = labels.find((item) => item.name === 'Reading')!
  const tag = labels.find((item) => item.name === 'أَفكار')!
  const secondTag = labels.find((item) => item.kind === 'tag' && item.name === 'Research')!
  for (const label of labels) expect(await knowledgeRepository.setLibraryMembership(note.id, label.id, true)).toBe(true)
  expect(await knowledgeRepository.setLibraryMembership(note.id, tag.id, true)).toBe(true)
  await knowledgeRepository.setLibraryMembership('another', research.id, true)
  expect(await knowledgeRepository.renameLibraryLabel(tag.id, 'Learning')).toBe('saved')
  expect(await knowledgeRepository.renameLibraryLabel(tag.id, ' RESEARCH ')).toBe('duplicate')
  const renamed = (await knowledgeRepository.listLibraryLabels()).find((item) => item.id === tag.id)!
  expect(renamed).toMatchObject({ id: tag.id, name: 'Learning', createdAt: tag.createdAt })
  const removed = await knowledgeRepository.remove(note.id)
  expect(removed?.collectionIds).toEqual(expect.arrayContaining([research.id, reading.id]))
  expect(removed?.tagIds).toHaveLength(2)
  await knowledgeRepository.deleteLibraryLabel(research.id)
  await knowledgeRepository.restore(removed!)
  expect(await knowledgeRepository.listSaved()).toEqual(expect.arrayContaining([
    { ...note, collectionIds: [reading.id], tagIds: expect.arrayContaining([tag.id, secondTag.id]) },
    { ...note, id: 'another', dedupeKey: 'another', collectionIds: [] },
  ]))
  expect(await knowledgeRepository.setLibraryMembership(note.id, tag.id, false)).toBe(true)
  expect((await knowledgeRepository.listSaved()).find((item) => item.id === note.id)?.tagIds).toEqual([secondTag.id])
})
