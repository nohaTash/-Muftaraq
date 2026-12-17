/**
 * Minimal IndexedDB wrapper (browser built-in database, no library).
 * Only repositories import this file — UI code never talks to IndexedDB directly
 * (spec ch.18: "Repository layer isolates persistence").
 */
export const DB_NAME = 'muftaraq'
export const DB_VERSION = 3

export type StoreName =
  | 'sessions'
  | 'intervals'
  | 'progress'
  | 'balance'
  | 'studioProjects'
  | 'studioMedia'
  | 'studioMediaFiles'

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
      if (!db.objectStoreNames.contains('studioProjects')) {
        const projects = db.createObjectStore('studioProjects', { keyPath: 'id' })
        projects.createIndex('byWorkspace', 'workspaceId')
      }
      if (!db.objectStoreNames.contains('studioMedia')) {
        const media = db.createObjectStore('studioMedia', { keyPath: 'id' })
        media.createIndex('byWorkspace', 'workspaceId')
      }
      if (!db.objectStoreNames.contains('studioMediaFiles')) {
        db.createObjectStore('studioMediaFiles', { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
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
  return withStores([name], mode, (tx) => work(tx.objectStore(name)))
}

/** Runs work across multiple stores in one atomic transaction. */
export async function withStores<T>(
  names: StoreName[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  const db = await openDatabase()
  const tx = db.transaction(names, mode)
  const result = await work(tx)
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
