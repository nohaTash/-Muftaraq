import { promisify, withStore, withStores } from '@/services/db/database'
import type { ListeningInterval } from '@/types/listening'
import type { DismissedSuggestion, Discovery, LibraryLabel, LibraryLabelKind, SavedItem } from '@/types/knowledge'
import { normalizeArabic } from '@/features/knowledge/arabic'
import { notifyKnowledgeChange } from '@/stores/knowledgeRevision'

export type SaveResult = { status: 'saved'; item: SavedItem } | { status: 'duplicate'; item: SavedItem }
export type NoteUpdate = 'saved' | 'missing' | 'empty' | 'duplicate'
type LabelUpdate = 'saved' | 'missing' | 'invalid' | 'duplicate'
const labelField = { collection: 'collectionIds', tag: 'tagIds' } as const

function normalizeLabel(name: string) {
  return name.normalize('NFKC').replace(/[\p{Cf}\u0640\u064B-\u065F\u0670]/gu, '')
    .trim().toLowerCase().replace(/\s+/gu, ' ').replace(/[إأآٱ]/gu, 'ا')
}

function readSaved(store: IDBObjectStore, id: string) {
  return promisify(store.get(id) as IDBRequest<SavedItem | undefined>)
}

function readLabel(store: IDBObjectStore, id: string) {
  return promisify(store.get(id) as IDBRequest<LibraryLabel | undefined>)
}

function saveLabel(name: string, getLabel: (store: IDBObjectStore) => LibraryLabel | undefined | Promise<LibraryLabel | undefined>) {
  return withStore('libraryLabels', 'readwrite', async (store): Promise<LabelUpdate> => {
    const clean = name.trim()
    const normalizedName = normalizeLabel(clean)
    if (!normalizedName || Array.from(clean).length > 60) return 'invalid'
    const label = await getLabel(store)
    if (!label) return 'missing'
    const duplicate = await promisify(store.index('byKindName').getKey([label.kind, normalizedName]))
    if (duplicate !== undefined && duplicate !== label.id) return 'duplicate'
    await promisify(store.put({ ...label, name: clean, normalizedName, updatedAt: new Date().toISOString() }))
    return 'saved'
  }).then((result) => { if (result === 'saved') notifyKnowledgeChange(); return result })
}

/** Personal knowledge memory (spec SM-07). Device-local; nothing leaves the browser. */
export const knowledgeRepository = {
  /** Saves once per dedupeKey. A second save of the same quote/idea returns the existing item. */
  save: (item: SavedItem) =>
    withStore('savedItems', 'readwrite', async (store): Promise<SaveResult> => {
      const existing = await promisify(store.index('byDedupe').get(item.dedupeKey) as IDBRequest<SavedItem | undefined>)
      if (existing) return { status: 'duplicate', item: existing }
      await promisify(store.add(item))
      return { status: 'saved', item }
    }).then((result) => { if (result.status === 'saved') notifyKnowledgeChange(); return result }),

  listSaved: () =>
    withStore('savedItems', 'readonly', (store) => promisify(store.getAll() as IDBRequest<SavedItem[]>)).then((items) =>
      items.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt)),
    ),

  updateNote: (id: string, note: string) =>
    withStore('savedItems', 'readwrite', async (store): Promise<NoteUpdate> => {
      const item = await promisify(store.get(id) as IDBRequest<SavedItem | undefined>)
      if (!item) return 'missing'
      const clean = note.trim()
      if (!clean && item.kind === 'idea') return 'empty'
      if (clean === item.note) return 'saved'
      let dedupeKey = item.dedupeKey
      const suffix = `:${normalizeArabic(item.note)}`
      if (item.kind === 'idea' && dedupeKey.startsWith(`idea:${item.versionId}:`) && dedupeKey.endsWith(suffix)) {
        dedupeKey = `${dedupeKey.slice(0, -suffix.length)}:${normalizeArabic(clean)}`
        const duplicate = await promisify(store.index('byDedupe').getKey(dedupeKey))
        if (duplicate !== undefined && duplicate !== id) return 'duplicate'
      }
      const next = { ...item, note: clean, dedupeKey, updatedAt: new Date().toISOString() }
      await promisify(store.put(next))
      return 'saved'
    }).then((status) => { if (status === 'saved') notifyKnowledgeChange(); return status }),

  remove: (id: string) => withStore('savedItems', 'readwrite', async (store) => {
    const item = await readSaved(store, id)
    if (item) await promisify(store.delete(id))
    return item
  }).then((item) => { if (item) notifyKnowledgeChange(); return item }),

  /** Restores an item exactly as it was (undo after delete). */
  restore: (item: SavedItem) => withStores(['savedItems', 'libraryLabels'], 'readwrite', async (tx) => {
    const labels = tx.objectStore('libraryLabels')
    const restored = { ...item }
    for (const kind of ['collection', 'tag'] as const) {
      const field = labelField[kind]
      if (!item[field]) continue
      const valid = await Promise.all([...new Set(item[field])].map((id) => readLabel(labels, id)))
      restored[field] = valid.filter((label) => label?.kind === kind).map((label) => label!.id)
    }
    await promisify(tx.objectStore('savedItems').add(restored))
  }).then(notifyKnowledgeChange),

  listLibraryLabels: () => withStore('libraryLabels', 'readonly', (store) => promisify(store.getAll() as IDBRequest<LibraryLabel[]>))
    .then((items) => items.toSorted((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))),

  createLibraryLabel: (kind: LibraryLabelKind, name: string) => saveLabel(name, () => ({
    id: crypto.randomUUID(), kind, name: '', normalizedName: '', createdAt: new Date().toISOString(), updatedAt: '',
  })),

  renameLibraryLabel: (id: string, name: string) => saveLabel(name, (store) => readLabel(store, id)),

  deleteLibraryLabel: (id: string) => withStores(['savedItems', 'libraryLabels'], 'readwrite', async (tx) => {
    const labels = tx.objectStore('libraryLabels')
    const label = await readLabel(labels, id)
    if (!label) return false
    const saved = tx.objectStore('savedItems')
    const items = await promisify(saved.getAll() as IDBRequest<SavedItem[]>)
    const field = labelField[label.kind]
    for (const item of items) {
      if (item[field]?.includes(id)) await promisify(saved.put({ ...item, [field]: item[field].filter((value) => value !== id) }))
    }
    await promisify(labels.delete(id))
    return true
  }).then((deleted) => { if (deleted) notifyKnowledgeChange(); return deleted }),

  setLibraryMembership: (itemId: string, labelId: string, assigned: boolean) =>
    withStores(['savedItems', 'libraryLabels'], 'readwrite', async (tx) => {
      const saved = tx.objectStore('savedItems')
      const [item, label] = await Promise.all([readSaved(saved, itemId), readLabel(tx.objectStore('libraryLabels'), labelId)])
      if (!item || !label) return false
      const field = labelField[label.kind]
      const ids = new Set(item[field])
      if (ids.has(labelId) === assigned) return true
      if (assigned) ids.add(labelId)
      else ids.delete(labelId)
      await promisify(saved.put({ ...item, [field]: [...ids] }))
      return true
    }).then((saved) => { if (saved) notifyKnowledgeChange(); return saved }),

  recordDiscovery: (relationId: string, via: Discovery['via']) =>
    withStore('discoveries', 'readwrite', async (store) => {
      const existing = await promisify(store.get(relationId) as IDBRequest<Discovery | undefined>)
      if (existing) return false
      await promisify(store.put({ relationId, via, discoveredAt: new Date().toISOString() } satisfies Discovery))
      return true
    }).then((added) => { if (added) notifyKnowledgeChange() }),

  listDiscoveries: () => withStore('discoveries', 'readonly', (store) => promisify(store.getAll() as IDBRequest<Discovery[]>)),

  dismissSuggestion: (id: string) =>
    withStore('dismissedSuggestions', 'readwrite', (store) =>
      promisify(store.put({ id, dismissedAt: new Date().toISOString() } satisfies DismissedSuggestion)),
    ).then(notifyKnowledgeChange),

  listDismissed: () =>
    withStore('dismissedSuggestions', 'readonly', (store) => promisify(store.getAll() as IDBRequest<DismissedSuggestion[]>)),

  /** Every interval actually heard (all sessions) — the evidence for "what you explored". */
  listAllIntervals: () => withStore('intervals', 'readonly', (store) => promisify(store.getAll() as IDBRequest<ListeningInterval[]>)),
}
