import { File as NodeFile } from 'node:buffer'
import { promisify, withStore, withStores } from '@/services/db/database'
import { studioMediaRepository } from '@/services/repositories/studioMediaRepository'
import type { StudioMediaInput } from '@/types/studioMedia'

const details: StudioMediaInput = {
  title: '  Oral history interview  ',
  description: '  Interview with the archive team.  ',
  category: 'Interviews',
  tags: ['history', 'oral history', 'history'],
  sourceRights: 'Permission granted for internal production.',
  sourceUrl: 'https://example.org/source',
}

const audioFile = () => new File(['audio bytes'], 'interview.mp3', { type: 'audio/mpeg' })

describe('Studio media repository (IndexedDB)', () => {
  beforeEach(async () => {
    Object.defineProperty(globalThis, 'File', { configurable: true, writable: true, value: NodeFile })
    await withStores(['studioMedia', 'studioMediaFiles'], 'readwrite', async (tx) => {
      await Promise.all([
        promisify(tx.objectStore('studioMedia').clear()),
        promisify(tx.objectStore('studioMediaFiles').clear()),
      ])
    })
  })

  it('stores media metadata and file blobs, scoped to the current workspace', async () => {
    const asset = await studioMediaRepository.create('WS-001', { ...details, file: audioFile() })

    expect(asset.title).toBe('Oral history interview')
    expect(asset.description).toBe('Interview with the archive team.')
    expect(asset.mediaType).toBe('audio')
    expect(asset.tags).toEqual(['history', 'oral history'])
    expect(await studioMediaRepository.list('WS-001')).toEqual([asset])
    expect(await studioMediaRepository.list('WS-002')).toEqual([])

    const blob = await studioMediaRepository.getFile('WS-001', asset.id)
    expect(blob?.type).toBe('audio/mpeg')
    expect(blob?.size).toBeGreaterThan(0)
    await expect(studioMediaRepository.getFile('WS-002', asset.id)).rejects.toThrow(
      'Media asset not found in this workspace',
    )
  })

  it('updates metadata and replaces the file atomically', async () => {
    const asset = await studioMediaRepository.create('WS-001', { ...details, file: audioFile() })
    const video = new File(['video bytes'], 'interview.mp4', { type: 'video/mp4' })

    const updated = await studioMediaRepository.update('WS-001', asset.id, {
      ...details,
      title: 'Edited interview',
      sourceRights: 'Cleared for internal use.',
      file: video,
    })

    expect(updated.title).toBe('Edited interview')
    expect(updated.mediaType).toBe('video')
    expect(updated.fileName).toBe('interview.mp4')
    expect((await studioMediaRepository.getFile('WS-001', asset.id))?.type).toBe('video/mp4')
  })

  it('removes metadata and the associated blob after workspace validation', async () => {
    const asset = await studioMediaRepository.create('WS-001', { ...details, file: audioFile() })

    await expect(studioMediaRepository.remove('WS-002', asset.id)).rejects.toThrow(
      'Media asset not found in this workspace',
    )
    await studioMediaRepository.remove('WS-001', asset.id)

    expect(await studioMediaRepository.list('WS-001')).toEqual([])
    await expect(studioMediaRepository.getFile('WS-001', asset.id)).rejects.toThrow(
      'Media asset not found in this workspace',
    )
    const orphanedFile = await withStore('studioMediaFiles', 'readonly', (store) =>
      promisify(store.get(asset.id) as IDBRequest<unknown>),
    )
    expect(orphanedFile).toBeUndefined()
  })

  it('rejects unsupported files and invalid metadata without writing records', async () => {
    const unsupported = new File(['document'], 'notes.txt', { type: 'text/plain' })
    await expect(studioMediaRepository.create('WS-001', { ...details, file: unsupported })).rejects.toThrow(
      'Only audio and video files are supported',
    )
    await expect(
      studioMediaRepository.create('WS-001', { ...details, sourceRights: '  ', file: audioFile() }),
    ).rejects.toThrow('Source rights must be 1–500 characters')
    await expect(
      studioMediaRepository.create('WS-001', { ...details, sourceUrl: 'javascript:alert(1)', file: audioFile() }),
    ).rejects.toThrow('Source URL must be a valid HTTP or HTTPS URL')
    expect(await studioMediaRepository.list('WS-001')).toEqual([])
  })
})
