/**
 * Minimal IndexedDB wrapper (browser built-in database, no library).
 * Only repositories import this file — UI code never talks to IndexedDB directly
 * (spec ch.18: "Repository layer isolates persistence").
 */
export const DB_NAME = 'muftaraq'
export const DB_VERSION = 6

export type StoreName =
  | 'sessions' | 'intervals' | 'progress' | 'balance' | 'branchCheckpoints' | 'deferred'
  // v3 — personal knowledge memory
  | 'savedItems' | 'discoveries' | 'dismissedSuggestions'
  // v4 — deep dives the listener postponed ("deferred path")
  | 'laterDives'
  // v5 — moves between episodes taken through a fork (the personal path)
  | 'transitions'
  | 'learningEvents'

let dbPromise: Promise<IDBDatabase> | null = null

export function openDatabase(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains('sessions')) db.createObjectStore('sessions', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('intervals')) {
        const intervals = db.createObjectStore('intervals', { keyPath: 'id', autoIncrement: true })
        intervals.createIndex('bySession', 'sessionId')
        intervals.createIndex('byContent', 'contentId')
      }
      if (!db.objectStoreNames.contains('progress')) db.createObjectStore('progress', { keyPath: 'contentId' })
      if (!db.objectStoreNames.contains('balance')) db.createObjectStore('balance', { keyPath: 'date' })
      if (!db.objectStoreNames.contains('branchCheckpoints')) db.createObjectStore('branchCheckpoints', { keyPath: 'sessionId' })
      if (!db.objectStoreNames.contains('deferred')) db.createObjectStore('deferred', { keyPath: 'id' })
      // v3: added stores only — existing v2 data is untouched.
      if (!db.objectStoreNames.contains('savedItems')) {
        const saved = db.createObjectStore('savedItems', { keyPath: 'id' })
        saved.createIndex('byDedupe', 'dedupeKey', { unique: true })
        saved.createIndex('byContent', 'contentId')
      }
      if (!db.objectStoreNames.contains('discoveries')) db.createObjectStore('discoveries', { keyPath: 'relationId' })
      if (!db.objectStoreNames.contains('dismissedSuggestions')) db.createObjectStore('dismissedSuggestions', { keyPath: 'id' })
      // v4: one added store — nothing else changes.
      if (!db.objectStoreNames.contains('laterDives')) db.createObjectStore('laterDives', { keyPath: 'id' })
      // v5: one added store.
      if (!db.objectStoreNames.contains('transitions')) db.createObjectStore('transitions', { keyPath: 'id', autoIncrement: true })
      if (!db.objectStoreNames.contains('learningEvents')) {
        const events = db.createObjectStore('learningEvents', { keyPath: ['sessionId', 'order'] })
        events.createIndex('bySession', 'sessionId')
      }
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        dbPromise = null
      }
      resolve(db)
    }
    request.onerror = () => reject(request.error)
  })
  return dbPromise
}

/** Turns an IDBRequest into a Promise. */
export function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/** Runs `work` inside one transaction and resolves when it has committed. */
export async function withStore<T>(
  name: StoreName,
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => Promise<T> | T,
): Promise<T> {
  const db = await openDatabase()
  const tx = db.transaction(name, mode)
  const result = await work(tx.objectStore(name))
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
  return result
}

/** Test helper: forget the cached connection (used with fake-indexeddb). */
export function resetDatabaseConnection() {
  dbPromise = null
}
