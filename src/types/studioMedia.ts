export type StudioMediaType = 'audio' | 'video'

export interface StudioMediaAsset {
  id: string
  workspaceId: string
  title: string
  description: string
  category: string
  tags: string[]
  sourceRights: string
  sourceUrl: string
  mediaType: StudioMediaType
  fileName: string
  mimeType: string
  size: number
  createdAt: string
  updatedAt: string
}

export interface StudioMediaInput {
  title: string
  description: string
  category: string
  tags: string[]
  sourceRights: string
  sourceUrl: string
  file?: File
}

export interface StudioMediaFileRecord {
  id: string
  blob: Blob
}
