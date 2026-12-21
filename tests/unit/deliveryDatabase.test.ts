import { Blob as NodeBlob } from 'node:buffer'
import { IDBDatabase as FakeDatabase, IDBFactory } from 'fake-indexeddb'
import { DB_NAME, DB_VERSION, openDatabase, promisify, resetDatabaseConnection } from '@/services/db/database'
import type { StoreName } from '@/services/db/database'

type Fixture = {
  name: StoreName
  keyPath: string | string[]
  autoIncrement?: boolean
  row: Record<string, unknown>
  indexes?: [name: string, keyPath: string | string[], unique?: boolean][]
}

const listening: Fixture[] = [
  { name: 'sessions', keyPath: 'id', row: { id: 'session', contentId: 'source' } },
  { name: 'intervals', keyPath: 'id', autoIncrement: true, row: { id: 1, sessionId: 'session', contentId: 'source', startMs: 1200 },
    indexes: [['bySession', 'sessionId'], ['byContent', 'contentId']] },
  { name: 'progress', keyPath: 'contentId', row: { contentId: 'source', positionMs: 2401 } },
  { name: 'balance', keyPath: 'date', row: { date: '2026-12-20', consumedMs: 1201 } },
]
const branching: Fixture[] = [
  { name: 'branchCheckpoints', keyPath: 'sessionId', row: { sessionId: 'session', positionMs: 1900 } },
  { name: 'deferred', keyPath: 'id', row: { id: 'option', versionId: 'original', checkpointMs: 2301 } },
]
const memory: Fixture[] = [
  { name: 'savedItems', keyPath: 'id', row: { id: 'note', contentId: 'source', collectionIds: ['c'], tagIds: ['t'],
    dedupeKey: 'note-original', note: 'A personal note', createdAt: '2026-12-20T00:00:00.000Z' },
    indexes: [['byDedupe', 'dedupeKey', true], ['byContent', 'contentId']] },
  { name: 'discoveries', keyPath: 'relationId', row: { relationId: 'rel', via: 'knowledge' } },
  { name: 'dismissedSuggestions', keyPath: 'id', row: { id: 'dismissed' } },
  { name: 'laterDives', keyPath: 'id', row: { id: 'legacy' } },
  { name: 'transitions', keyPath: 'id', autoIncrement: true, row: { id: 1, contentId: 'source', atMs: 2401 } },
]
const evidence: Fixture[] = [
  { name: 'learningEvents', keyPath: ['sessionId', 'order'], row: { sessionId: 'session', order: 1, atMs: 2401 },
    indexes: [['bySession', 'sessionId']] },
]
const labels: Fixture[] = [{
  name: 'libraryLabels', keyPath: 'id', row: { id: 'c', kind: 'collection', normalizedName: 'reading', name: 'Reading' },
  indexes: [['byKindName', ['kind', 'normalizedName'], true]],
}]
const studio: Fixture[] = [
  { name: 'studioProjects', keyPath: 'id', row: { id: 'project', workspaceId: 'WS-DEMO', title: 'A local episode' },
    indexes: [['byWorkspace', 'workspaceId']] },
  { name: 'studioMedia', keyPath: 'id', row: { id: 'media', workspaceId: 'WS-DEMO', projectId: 'project' },
    indexes: [['byWorkspace', 'workspaceId']] },
  { name: 'studioMediaFiles', keyPath: 'id', row: { id: 'media', blob: new NodeBlob([new Uint8Array([1, 2, 3])], { type: 'audio/wav' }) } },
]
const listener5 = [...listening, ...branching, ...memory]
const listener7 = [...listener5, ...evidence, ...labels]
const expected = [...listener7, ...studio]

async function seed(version: number, fixtures: Fixture[], name = DB_NAME) {
  const request = indexedDB.open(name, version)
  request.onupgradeneeded = () => {
    for (const fixture of fixtures) {
      const store = request.result.createObjectStore(fixture.name, { keyPath: fixture.keyPath, autoIncrement: fixture.autoIncrement })
      for (const [index, key, unique] of fixture.indexes ?? []) store.createIndex(index, key, { unique })
      store.add(fixture.row)
    }
  }
  return promisify(request)
}

function expectUnifiedSchema(db: IDBDatabase) {
  expect(db.version).toBe(8)
  expect([...db.objectStoreNames].sort()).toEqual(expected.map(({ name }) => name).sort())
  const transaction = db.transaction(expected.map(({ name }) => name))
  for (const fixture of expected) {
    const store = transaction.objectStore(fixture.name)
    expect(store.keyPath).toEqual(fixture.keyPath)
    expect(store.autoIncrement).toBe(fixture.autoIncrement ?? false)
    for (const [name, key, unique] of fixture.indexes ?? []) {
      expect(store.index(name).keyPath).toEqual(key)
      expect(store.index(name).unique).toBe(unique ?? false)
    }
  }
}

beforeEach(() => {
  resetDatabaseConnection()
  globalThis.indexedDB = new IDBFactory()
})

it.each([
  { profile: 'listener v2', version: 2, stores: [...listening, ...branching] },
  { profile: 'listener v5', version: 5, stores: listener5 },
  { profile: 'listener v6', version: 6, stores: [...listener5, ...evidence] },
  { profile: 'listener v7', version: 7, stores: listener7 },
  { profile: 'Studio v3', version: 3, stores: [...listening, ...studio] },
  { profile: 'Studio v6', version: 6, stores: [...listener5, ...studio] },
])('preserves $profile data and indexes when upgrading to v8', async ({ version, stores }) => {
  const prior = await seed(version, stores)
  prior.close()

  const db = await openDatabase()
  expectUnifiedSchema(db)
  const transaction = db.transaction(stores.map(({ name }) => name))
  const actualRows = await Promise.all(stores.map(({ name }) => promisify(transaction.objectStore(name).getAll())))
  for (const [index, fixture] of stores.entries()) {
    if (fixture.name === 'studioMediaFiles') {
      const [file] = actualRows[index] as { id: string; blob: NodeBlob }[]
      expect(file.id).toBe('media')
      expect(file.blob.type).toBe('audio/wav')
      expect([...new Uint8Array(await file.blob.arrayBuffer())]).toEqual([1, 2, 3])
    } else {
      expect(actualRows[index], fixture.name).toEqual([fixture.row])
    }
  }
  db.close()
})

it('creates a fresh v8 schema while leaving the separate Studio episode database in place', async () => {
  const separate = indexedDB.open('muftaraq-studio-episodes', 1)
  separate.onupgradeneeded = () => {
    separate.result.createObjectStore('originals').add('original', 'episode')
    separate.result.createObjectStore('versions', { keyPath: 'id' }).add({ id: 'version', key: 'episode' })
  }
  const editorial = await promisify(separate)
  const db = await openDatabase()
  expectUnifiedSchema(db)
  expect(await promisify(editorial.transaction('versions').objectStore('versions').get('version')))
    .toEqual({ id: 'version', key: 'episode' })
  expect(editorial.version).toBe(1)
  db.close()
  editorial.close()
})

it('keeps the prior v7 data if the v8 transaction aborts and can retry', async () => {
  const prior = await seed(7, listener7)
  prior.close()
  const create = FakeDatabase.prototype.createObjectStore
  const abort = vi.spyOn(FakeDatabase.prototype, 'createObjectStore').mockImplementation(function (this: InstanceType<typeof FakeDatabase>, ...args) {
    const store = create.apply(this, args)
    if (args[0] === 'studioMediaFiles') store.transaction.abort()
    return store
  })
  try {
    await expect(openDatabase()).rejects.toMatchObject({ name: 'AbortError' })
  } finally {
    abort.mockRestore()
  }
  const unchanged = await promisify(indexedDB.open(DB_NAME))
  expect(unchanged.version).toBe(7)
  expect(unchanged.objectStoreNames.contains('studioProjects')).toBe(false)
  unchanged.close()

  const db = await openDatabase()
  expect(db.version).toBe(DB_VERSION)
  expectUnifiedSchema(db)
  expect(await promisify(db.transaction('libraryLabels').objectStore('libraryLabels').get('c'))).toEqual(labels[0].row)
  db.close()
})

