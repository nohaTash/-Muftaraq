import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { mediaRoute } from '../src/data/knowledge/mediaRoute.ts'
import type { AuthoredCatalog, IngestedMeta } from '../src/data/knowledge/ingestedCatalog'
import type { Bilingual, DeepDive } from '../src/types/media'
import type { MediaObject } from '../worker/media'
import type { R2VideoMetadata } from './s3.ts'
import { verifyVideoObject, type VideoVerification } from './verification.ts'


export const videoObjects = new Map([
  ['ALHANOUF-SITT-SHAKHSIYAT-SAMMA', 'video/ALHANOUF-SITT-SHAKHSIYAT-SAMMA.mp4'],
  ['SHAY-KAYF-TAQUL-LA', 'video/SHAY-KAYF-TAQUL-LA.mp4'],
  ['FNJAN-KAYF-TAFHAM-NAFSAK', 'video/FNJAN-KAYF-TAFHAM-NAFSAK.mp4'],
])


const versionPattern = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/

const hasText = (value?: Bilingual) => typeof value?.en === 'string' && typeof value.ar === 'string' && Boolean(value.en.trim() && value.ar.trim())
const text = (value: Bilingual): Bilingual => ({ ar: value.ar, en: value.en })
const positiveInteger = (value: number) => Number.isSafeInteger(value) && value > 0

function validLink(value: string) {
  try {
    if (typeof value !== 'string') return false
    const link = new URL(value)
    return (link.protocol === 'https:' || link.protocol === 'http:') && !link.username && !link.password
  } catch {
    return false
  }
}

function authoredRecord(entries: IngestedMeta[], contentId: string): IngestedMeta | undefined {
  const matches = entries.filter(entry => entry?.contentId === contentId)
  if (matches.length !== 1) return
  const { versionId, program, title, description, rights, license, audio, addedAt, language, type, deeper } = matches[0]
  if (rights !== 'cleared' || typeof versionId !== 'string' || !versionPattern.test(versionId) ||
      !hasText(title) || !hasText(description) || !program || typeof program.id !== 'string' ||
      !hasText(program.title) || !Array.isArray(program.categoryIds) ||
      !program.categoryIds.every(id => typeof id === 'string') || !['blue', 'violet', 'rose'].includes(program.tone) ||
      !audio?.video || audio.url !== `/video/ingested/${contentId}.mp4` || !positiveInteger(audio.durationMs) || !positiveInteger(audio.video.width) ||
      !positiveInteger(audio.video.height) || !license || !hasText(license.author) ||
      typeof license.name !== 'string' || !license.name.trim() ||
      typeof license.sourceTitle !== 'string' || !license.sourceTitle.trim() ||
      !validLink(license.sourceUrl) || !validLink(license.url)) return

  return {
    contentId, versionId, rights,
    title: text(title), description: text(description),
    ...(typeof type === 'string' && { type }), ...(typeof language === 'string' && { language }),
    ...(typeof addedAt === 'string' && { addedAt }),
    program: { id: program.id, title: text(program.title), categoryIds: program.categoryIds, tone: program.tone },
    audio: {
      url: mediaRoute({ contentId, versionId, mediaId: `MA-${contentId}` }),
      durationMs: audio.durationMs, video: { width: audio.video.width, height: audio.video.height },
    },
    license: {
      name: license.name, url: license.url, author: text(license.author), sourceTitle: license.sourceTitle, sourceUrl: license.sourceUrl,
      changes: hasText(license.changes) ? text(license.changes!) : { ar: '', en: '' },
    },
    ...(Array.isArray(deeper) && { deeper: deeper.filter(validDive).map(dive => ({
      id: dive.id, startMs: dive.startMs, endMs: dive.endMs, targetContentId: dive.targetContentId, targetStartMs: dive.targetStartMs,
      ...(typeof dive.targetVersionId === 'string' && { targetVersionId: dive.targetVersionId }),
      ...(typeof dive.contextSegmentId === 'string' && { contextSegmentId: dive.contextSegmentId }),
      ...(dive.interactive === false && { interactive: false as const }),
      topic: text(dive.topic), reason: text(dive.reason),
    })) }),
  }
}

function validDive(dive: DeepDive) {
  return dive && typeof dive.id === 'string' && typeof dive.targetContentId === 'string' &&
    Number.isSafeInteger(dive.startMs) && Number.isSafeInteger(dive.endMs) && Number.isSafeInteger(dive.targetStartMs) &&
    hasText(dive.topic) && hasText(dive.reason)
}

export async function loadAuthoredCatalog(root: string): Promise<AuthoredCatalog> {
  async function read<T>(name: string, fallback: T): Promise<T> {
    try {
      return JSON.parse(await readFile(join(root, 'src/data/knowledge', name), 'utf8')) ?? fallback
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return fallback
      throw new Error('Could not read authored local video metadata')
    }
  }
  const [entries, sections, chapters] = await Promise.all([
    read<IngestedMeta[]>('catalog.local.json', []),
    read<AuthoredCatalog['sections']>('segments.local.json', {}),
    read<AuthoredCatalog['chapters']>('chapters.local.json', {}),
  ])
  return { entries: Array.isArray(entries) ? entries : [], sections, chapters }
}

export async function prepareVideos(catalog: AuthoredCatalog, inspect?: (key: string) => Promise<R2VideoMetadata | null>,
  verification?: VideoVerification) {
  const verified = new Map<string, R2VideoMetadata>()
  const allowlist = new Map<string, MediaObject>()
  const projected: AuthoredCatalog = { entries: [], sections: {}, chapters: {} }
  const status = await Promise.all(Array.from(videoObjects, async ([contentId, key]) => {
    if (!inspect) return `${contentId} — awaiting local R2 settings`
    let object
    try {
      object = await inspect(key)
    } catch {
      return `${contentId} — object could not be verified`
    }
    if (!object) return `${contentId} — object missing`
    const record = authoredRecord(catalog.entries, contentId)
    if (!record) return `${contentId} — object present, authored metadata or rights clearance pending`
    const issue = verifyVideoObject(record, key, object, verification?.manifest.get(contentId), verification?.uploads.get(contentId))
    if (issue) return `${contentId} — ${issue}`

    verified.set(key, object)
    allowlist.set(record.audio.url, { key, contentType: 'video/mp4' })
    const branchApproved = verification?.branchingApproved?.get(contentId) === record.versionId
    if (record.deeper && !branchApproved) {
      record.deeper = record.deeper.map((dive) => ({ ...dive, interactive: false }))
    }
    projected.entries.push(record)
    const sections = catalog.sections[contentId]
    if (Array.isArray(sections)) {
      projected.sections[contentId] = sections
        .filter(section => section && typeof section.id === 'string' && Number.isSafeInteger(section.startMs) && Number.isSafeInteger(section.endMs))
        .map(({ id, startMs, endMs }) => ({ id, startMs, endMs }))
    }
    const sectionIds = new Set(projected.sections[contentId]?.map(section => section.id))
    for (const [id, chapter] of Object.entries(catalog.chapters)) {
      if ((id.startsWith(`${contentId}-`) || sectionIds.has(id)) && hasText(chapter?.title)) {
        projected.chapters[id] = { title: text(chapter.title) }
      }
    }
    return `${contentId} — available (${object.size} bytes)`
  }))
  const entriesById = new Map(projected.entries.map(entry => [entry.contentId, entry]))
  projected.entries = catalog.entries.flatMap(entry => {
    const available = entriesById.get(entry?.contentId)
    return available ? [available] : []
  })
  return { verified, allowlist, projected, status }
}
