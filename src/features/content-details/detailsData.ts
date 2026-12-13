import { coveredMs } from '@/features/player/listeningMath'
import { paths } from '@/routes/paths'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { ListeningInterval } from '@/types/listening'
import type { Bilingual, Content, ContentSegment } from '@/types/media'

/** Presentation records supplied by future modules after disclosure and rights checks. */
export interface BranchPreviewRecord {
  id: string
  atMs: number
  structure: 'return' | 'divergent'
  options: readonly { id: string; title: Bilingual; durationMs?: number; returnAtMs?: number }[]
}

interface Evidence {
  contentId: string
  versionId: string
  timestampMs?: number
  segmentId?: string
  speaker?: Bilingual
}

export type KnowledgeRecord = { id: string; text: Bilingual } & (
  | { kind: 'quote'; origin: 'original'; evidence: Evidence & ({ timestampMs: number } | { segmentId: string }) }
  | { kind: 'concept' | 'topic' | 'idea'; origin: 'original' | 'paraphrase' | 'ai'; evidence: Evidence }
  | { kind: 'relationship'; certainty: 'documented' | 'suggested'; evidence: Evidence }
)

type DocumentedLink = { contentId: string; reason: 'knowledge' | 'lineage' }
type RelationshipReason = DocumentedLink['reason'] | 'program' | 'category'

export function relatedContent(content: Content, links: readonly DocumentedLink[] = []) {
  const categories = catalogRepository.getProgram(content.programId)?.categoryIds ?? []
  const documented = new Map(links.map((link) => [link.contentId, link.reason]))
  const results: { content: Content; reason: RelationshipReason }[] = []
  for (const candidate of catalogRepository.listContents()) {
    if (candidate.id === content.id) continue
    const sharedCategory = catalogRepository.getProgram(candidate.programId)?.categoryIds.some((id) => categories.includes(id))
    const reason = candidate.programId === content.programId ? 'program' : documented.get(candidate.id) ?? (sharedCategory ? 'category' : undefined)
    if (reason) results.push({ content: candidate, reason })
  }
  const order: Record<RelationshipReason, number> = { program: 0, knowledge: 1, lineage: 1, category: 2 }
  return results.sort((a, b) => order[a.reason] - order[b.reason])
}

export function segmentCoverage(segment: ContentSegment, intervals: readonly ListeningInterval[]) {
  return coveredMs(intervals.filter((interval) => interval.contentId === segment.contentId).map((interval) => ({
    startMs: Math.max(interval.startMs, segment.startMs),
    endMs: Math.min(interval.endMs, segment.endMs),
  })))
}

export function assistantDraftTarget(content: Content, draft: string) {
  return { pathname: paths.app.ai, search: new URLSearchParams({ draft, content: content.id, version: content.versionId }).toString() }
}

export function getDraftContent(contentId: string | null, versionId: string | null) {
  const content = catalogRepository.getContent(contentId ?? undefined)
  return content && content.versionId === versionId && !content.playbackRestricted ? content : undefined
}

/** Keep the precision of an archive date. A year or month never implies a day. */
export function formatPublicationDate(value: string | undefined, locale: string) {
  if (!value || !/^\d{4}(?:-\d{2}(?:-\d{2}(?:T.+)?)?)?$/.test(value)) return undefined
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return undefined
  if (value.length === 10 && date.toISOString().slice(0, 10) !== value) return undefined
  const precision: Intl.DateTimeFormatOptions = { year: 'numeric' }
  if (value.length > 4) precision.month = 'short'
  if (value.length > 7) precision.day = 'numeric'
  return new Intl.DateTimeFormat(locale, { ...precision, calendar: 'gregory', timeZone: 'UTC' }).format(date)
}
