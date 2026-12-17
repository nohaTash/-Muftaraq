import { promisify, withStore, withStores } from '@/services/db/database'
import type { StudioMediaAsset, StudioMediaFileRecord, StudioMediaInput } from '@/types/studioMedia'

const stores = ['studioMedia', 'studioMediaFiles'] as const

function mediaTypeFor(file: File) {
  if (!file.size) throw new Error('The selected file is empty')
  if (file.type.startsWith('audio/')) return 'audio'
  if (file.type.startsWith('video/')) return 'video'
  throw new Error('Only audio and video files are supported')
}

function validateMetadata(input: StudioMediaInput) {
  if (!input.title.trim() || input.title.trim().length > 120) throw new Error('Title must be 1–120 characters')
  if (input.description.length > 4000) throw new Error('Description must not exceed 4000 characters')
  if (!input.category.trim() || input.category.trim().length > 80) throw new Error('Category must be 1–80 characters')
  if (input.tags.length > 20 || input.tags.some((tag) => !tag.trim() || tag.trim().length > 40)) {
    throw new Error('Tags must contain 1–40 characters, with no more than 20 tags')
  }
  if (!input.sourceRights.trim() || input.sourceRights.trim().length > 500) {
    throw new Error('Source rights must be 1–500 characters')
  }
  if (input.sourceUrl.length > 2048) throw new Error('Source URL is too long')
  if (input.sourceUrl.trim()) {
    let url: URL
    try {
      url = new URL(input.sourceUrl)
    } catch {
      throw new Error('Source URL must be a valid HTTP or HTTPS URL')
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error('Source URL must be a valid HTTP or HTTPS URL')
    }
  }
}

export interface StudioMediaRepository {
  list(workspaceId: string): Promise<StudioMediaAsset[]>
  create(workspaceId: string, input: StudioMediaInput): Promise<StudioMediaAsset>
  update(workspaceId: string, id: string, input: StudioMediaInput): Promise<StudioMediaAsset>
  remove(workspaceId: string, id: string): Promise<void>
  getFile(workspaceId: string, id: string): Promise<Blob | undefined>
}

export const studioMediaRepository: StudioMediaRepository = {
  list: async (workspaceId) => {
    if (!workspaceId.trim()) throw new Error('Workspace ID is required')
    return withStore('studioMedia', 'readonly', async (store) => {
      const assets = await promisify(store.index('byWorkspace').getAll(workspaceId) as IDBRequest<StudioMediaAsset[]>)
      return [...assets].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    })
  },

  create: async (workspaceId, input) => {
    if (!workspaceId.trim()) throw new Error('Workspace ID is required')
    validateMetadata(input)
    if (!input.file) throw new Error('Choose an audio or video file')
    const mediaType = mediaTypeFor(input.file)
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    const asset: StudioMediaAsset = {
      id,
      workspaceId,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category.trim(),
      tags: [...new Set(input.tags.map((tag) => tag.trim()))],
      sourceRights: input.sourceRights.trim(),
      sourceUrl: input.sourceUrl.trim(),
      mediaType,
      fileName: input.file.name,
      mimeType: input.file.type,
      size: input.file.size,
      createdAt: now,
      updatedAt: now,
    }
    const fileRecord: StudioMediaFileRecord = { id, blob: input.file }
    await withStores([...stores], 'readwrite', async (tx) => {
      await Promise.all([
        promisify(tx.objectStore('studioMedia').add(asset)),
        promisify(tx.objectStore('studioMediaFiles').add(fileRecord)),
      ])
    })
    return asset
  },

  update: async (workspaceId, id, input) => {
    if (!workspaceId.trim()) throw new Error('Workspace ID is required')
    validateMetadata(input)
    const replacementType = input.file ? mediaTypeFor(input.file) : undefined
    return withStores([...stores], 'readwrite', async (tx) => {
      const mediaStore = tx.objectStore('studioMedia')
      const existing = await promisify(mediaStore.get(id) as IDBRequest<StudioMediaAsset | undefined>)
      if (!existing || existing.workspaceId !== workspaceId) throw new Error('Media asset not found in this workspace')
      const updated: StudioMediaAsset = {
        ...existing,
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category.trim(),
        tags: [...new Set(input.tags.map((tag) => tag.trim()))],
        sourceRights: input.sourceRights.trim(),
        sourceUrl: input.sourceUrl.trim(),
        ...(input.file && replacementType
          ? {
              mediaType: replacementType,
              fileName: input.file.name,
              mimeType: input.file.type,
              size: input.file.size,
            }
          : {}),
        updatedAt: new Date().toISOString(),
      }
      const writes: Promise<unknown>[] = [promisify(mediaStore.put(updated))]
      if (input.file) {
        writes.push(promisify(tx.objectStore('studioMediaFiles').put({ id, blob: input.file } satisfies StudioMediaFileRecord)))
      }
      await Promise.all(writes)
      return updated
    })
  },

  remove: async (workspaceId, id) =>
    withStores([...stores], 'readwrite', async (tx) => {
      const mediaStore = tx.objectStore('studioMedia')
      const existing = await promisify(mediaStore.get(id) as IDBRequest<StudioMediaAsset | undefined>)
      if (!existing || existing.workspaceId !== workspaceId) throw new Error('Media asset not found in this workspace')
      await Promise.all([
        promisify(mediaStore.delete(id)),
        promisify(tx.objectStore('studioMediaFiles').delete(id)),
      ])
    }),

  getFile: async (workspaceId, id) =>
    withStores([...stores], 'readonly', async (tx) => {
      const [asset, file] = await Promise.all([
        promisify(tx.objectStore('studioMedia').get(id) as IDBRequest<StudioMediaAsset | undefined>),
        promisify(tx.objectStore('studioMediaFiles').get(id) as IDBRequest<StudioMediaFileRecord | undefined>),
      ])
      if (!asset || asset.workspaceId !== workspaceId) throw new Error('Media asset not found in this workspace')
      return file?.blob
    }),
}
