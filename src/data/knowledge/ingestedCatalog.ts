import type { Bilingual, Content, ContentSegment, ContentType, DeepDive, Program } from '../../types/media'
import chapters from './chapters.json'
import topicSegments from './segments.json'
import ingested from './catalog.json'
import r2Catalog from 'virtual:muftaraq-r2-catalog'

/**
 * Real episodes added through scripts/knowledge (ingest_episode.py → build_index.py).
 * catalog.json is generated from each episode's human-written meta.json (title, source, licence)
 * plus the measured audio duration — nothing in it is invented by the app.
 */
export interface IngestedMeta {
  contentId: string
  versionId: string
  type?: ContentType
  rights?: 'cleared' | 'unconfirmed'
  deeper?: DeepDive[]
  /** When the episode joined MUFTARAQ (ingestion), ISO. */
  addedAt?: string
  title: Bilingual
  description: Bilingual
  language?: string
  program: { id: string; title: Bilingual; categoryIds: string[]; tone: Program['tone'] }
  audio: { url: string; durationMs: number; video?: { width: number; height: number } }
  license: {
    name: string
    url: string
    author: Bilingual
    sourceTitle: string
    sourceUrl: string
    changes?: Bilingual
  }
}

/**
 * Local-only additions (git-ignored *.local.json): real media whose rights are not confirmed, for testing
 * on this machine. They are never committed, and unit tests (mode "test") ignore them for determinism.
 */
const localFiles = import.meta.env.DEV && import.meta.env.MODE === 'local-media-review'
  ? import.meta.glob<unknown>('./*.local.json', { eager: true, import: 'default' }) : {}
const liveReview = import.meta.env.DEV && import.meta.env.MODE === 'local-r2-review'
const localCatalog = liveReview ? r2Catalog.entries : (localFiles['./catalog.local.json'] as IngestedMeta[] | undefined) ?? []
type SegmentBounds = Record<string, { id: string; startMs: number; endMs: number }[]>
export interface AuthoredCatalog {
  entries: IngestedMeta[]
  sections: SegmentBounds
  chapters: Record<string, { title: Bilingual }>
}
const localSegments = liveReview ? r2Catalog.sections : (localFiles['./segments.local.json'] as SegmentBounds | undefined) ?? {}
const segmentBounds: SegmentBounds = { ...(topicSegments as SegmentBounds), ...localSegments }
const localChapters = liveReview ? r2Catalog.chapters : (localFiles['./chapters.local.json'] as Record<string, { title: Bilingual }> | undefined) ?? {}

const metas = [...new Map([...ingested as IngestedMeta[], ...localCatalog].map((entry) => [entry.contentId, entry])).values()]
const PART_MS = 5 * 60_000

/**
 * Chapters that follow the conversation (scripts/knowledge topic segmentation) for what is transcribed;
 * anything not transcribed yet keeps neutral 5-minute parts until it is.
 */
function episodeSegments(contentId: string, durationMs: number): ContentSegment[] {
  const topic = segmentBounds[contentId] ?? []
  if (!topic.length) return neutralSegments(contentId, durationMs)
  const coveredMs = topic.at(-1)!.endMs
  const rest = durationMs - coveredMs > 30_000
    ? neutralSegments(`${contentId}-R`, durationMs - coveredMs).map((s) => ({
        ...s, contentId, startMs: s.startMs + coveredMs, endMs: s.endMs + coveredMs,
        title: { ar: 'لم يُفرَّغ بعد', en: 'Not transcribed yet' },
      }))
    : []
  const segments = [...topic.map((t) => ({ ...t, contentId, title: { ar: '', en: '' } })), ...rest]
  if (!rest.length) segments[segments.length - 1] = { ...segments[segments.length - 1], endMs: durationMs }
  return segments.map((s, index) => ({ ...s, index, title: s.title.ar ? s.title : { ar: `القسم ${index + 1}`, en: `Chapter ${index + 1}` } }))
}

/** Neutral timed parts until a listener names the chapters (same rule as CC-WMEG-02). */
function neutralSegments(contentId: string, durationMs: number): ContentSegment[] {
  const count = Math.max(1, Math.ceil(durationMs / PART_MS))
  return Array.from({ length: count }, (_, i) => ({
    id: `${contentId}-S${i + 1}`,
    contentId,
    index: i,
    startMs: i * PART_MS,
    endMs: i === count - 1 ? durationMs : (i + 1) * PART_MS,
    title: { ar: `الجزء ${i + 1}`, en: `Part ${i + 1}` },
  }))
}

export function ingestedContents(existing: readonly Content[]): Content[] {
  const ids = new Set(existing.map((c) => c.id))
  return metas
    .filter((m) => !ids.has(m.contentId))
    .map((m) => ({
      id: m.contentId,
      versionId: m.versionId,
      programId: m.program.id,
      type: m.type ?? 'traditional',
      language: m.language ?? 'ar',
      title: m.title,
      description: m.description,
      audio: {
        id: `MA-${m.contentId}`,
        url: m.audio.url,
        kind: 'licensed' as const,
        durationMs: m.audio.durationMs,
        ...(m.audio.video ? { video: m.audio.video } : {}),
        rights: m.rights ?? 'cleared',
        license: {
          name: m.license.name,
          url: m.license.url ?? '',
          author: m.license.author,
          sourceTitle: m.license.sourceTitle,
          sourceUrl: m.license.sourceUrl ?? '',
          changes: m.license.changes ?? { ar: 'استُخرج الصوت فقط. المحتوى لم يُعدَّل.', en: 'Audio extracted only. Content unchanged.' },
        },
      },
      ...(m.addedAt ? { platformPublishedAt: m.addedAt } : {}),
      segments: episodeSegments(m.contentId, m.audio.durationMs),
      ...(m.deeper?.length ? { deepDives: m.deeper } : {}),
      origin: 'real' as const,
    }))
}

export function ingestedPrograms(existing: readonly Program[]): Program[] {
  const ids = new Set(existing.map((p) => p.id))
  const added = new Map<string, Program>()
  for (const m of metas) {
    if (ids.has(m.program.id) || added.has(m.program.id)) continue
    added.set(m.program.id, { id: m.program.id, workspaceId: 'WS-001', title: m.program.title, categoryIds: m.program.categoryIds, tone: m.program.tone, origin: 'real' })
  }
  return [...added.values()]
}

/**
 * Replaces neutral "Part n" titles with titles that say what each part is about
 * (src/data/knowledge/chapters.json — editorial titles first, transcript keywords otherwise).
 */
const chapterTitles = { ...(chapters as unknown as Record<string, { title: Bilingual; hint: string; method: string }>), ...localChapters }

export function withChapterTitles(contents: Content[]): Content[] {
  return contents.map((content) =>
    content.segments.some((s) => chapterTitles[s.id])
      ? { ...content, segments: content.segments.map((s) => (chapterTitles[s.id] ? { ...s, title: chapterTitles[s.id].title } : s)) }
      : content,
  )
}
