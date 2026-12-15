import { promisify, withStore } from '@/services/db/database'
import type { ListeningInterval } from '@/types/listening'
import type { DismissedSuggestion, Discovery, SavedItem } from '@/types/knowledge'

export type SaveResult = { status: 'saved'; item: SavedItem } | { status: 'duplicate'; item: SavedItem }

/** Personal knowledge memory (spec SM-07). Device-local; nothing leaves the browser. */
export const knowledgeRepository = {
  /** Saves once per dedupeKey. A second save of the same quote/idea returns the existing item. */
  save: (item: SavedItem) =>
    withStore('savedItems', 'readwrite', async (store): Promise<SaveResult> => {
      const existing = await promisify(store.index('byDedupe').get(item.dedupeKey) as IDBRequest<SavedItem | undefined>)
      if (existing) return { status: 'duplicate', item: existing }
      await promisify(store.add(item))
      return { status: 'saved', item }
    }),

  listSaved: () =>
    withStore('savedItems', 'readonly', (store) => promisify(store.getAll() as IDBRequest<SavedItem[]>)).then((items) =>
      items.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt)),
    ),

  updateNote: (id: string, note: string) =>
    withStore('savedItems', 'readwrite', async (store) => {
      const item = await promisify(store.get(id) as IDBRequest<SavedItem | undefined>)
      if (!item) return undefined
      const next = { ...item, note, updatedAt: new Date().toISOString() }
      await promisify(store.put(next))
      return next
    }),

  remove: (id: string) => withStore('savedItems', 'readwrite', (store) => promisify(store.delete(id))),

  /** Restores an item exactly as it was (undo after delete). */
  restore: (item: SavedItem) => withStore('savedItems', 'readwrite', (store) => promisify(store.put(item))),

  recordDiscovery: (relationId: string, via: Discovery['via']) =>
    withStore('discoveries', 'readwrite', async (store) => {
      const existing = await promisify(store.get(relationId) as IDBRequest<Discovery | undefined>)
      if (!existing) await promisify(store.put({ relationId, via, discoveredAt: new Date().toISOString() } satisfies Discovery))
    }),

  listDiscoveries: () => withStore('discoveries', 'readonly', (store) => promisify(store.getAll() as IDBRequest<Discovery[]>)),

  dismissSuggestion: (id: string) =>
    withStore('dismissedSuggestions', 'readwrite', (store) =>
      promisify(store.put({ id, dismissedAt: new Date().toISOString() } satisfies DismissedSuggestion)),
    ),

  listDismissed: () =>
    withStore('dismissedSuggestions', 'readonly', (store) => promisify(store.getAll() as IDBRequest<DismissedSuggestion[]>)),

  /** Every interval actually heard (all sessions) — the evidence for "what you explored". */
  listAllIntervals: () => withStore('intervals', 'readonly', (store) => promisify(store.getAll() as IDBRequest<ListeningInterval[]>)),
}
