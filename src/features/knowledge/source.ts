import { paths } from '@/routes/paths'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { canPlayContent } from '@/types/media'
import type { KnowledgeIndex, KnowledgePassage, KnowledgeSource, SavedItem } from '@/types/knowledge'

export function transcriptReviewLabel(status?: string) {
  if (status === 'human-verified') return 'k.source.verified'
  if (status === 'ai-corrected-unreviewed') return 'k.source.aiCorrected'
  return 'k.auto'
}

export function passageSource(passage: KnowledgePassage, atMs = passage.startMs): KnowledgeSource {
  const content = catalogRepository.getContent(passage.contentId)
  const mediaId = passage.mediaId ?? (content?.versionId === passage.versionId ? content.audio?.id : undefined)
  return { contentId: passage.contentId, versionId: passage.versionId, mediaId, atMs,
    passageId: passage.id, passageStartMs: passage.startMs, passageEndMs: passage.endMs }
}

export function savedSource(item: SavedItem): KnowledgeSource {
  const content = catalogRepository.getContent(item.contentId)
  const mediaId = item.mediaId ?? (content?.versionId === item.versionId ? content.audio?.id : undefined)
  return { contentId: item.contentId, versionId: item.versionId, mediaId,
    atMs: item.kind === 'idea' ? item.captureMs ?? item.startMs : item.startMs, passageId: item.passageId || undefined }
}

export function mapPassageLink(passage: KnowledgePassage, complete = false) {
  const source = passageSource(passage)
  return paths.app.knowledgeTab('map') + '&' + new URLSearchParams({
    passage: passage.id, version: source.versionId, content: source.contentId,
    ...(source.mediaId ? { media: source.mediaId } : {}),
    ...(complete ? { mode: 'complete' } : {}),
  })
}

export function libraryItemLink(id: string) {
  return paths.app.knowledgeTab('library') + '&' + new URLSearchParams({ saved: id })
}

export function resolveKnowledgeSource(source: KnowledgeSource, find = catalogRepository.getContent) {
  const content = find(source.contentId)
  if (!canPlayContent(content) || content.id !== source.contentId || content.versionId !== source.versionId ||
      content.audio.rights === 'unconfirmed' || (source.mediaId !== undefined && content.audio.id !== source.mediaId) ||
      !Number.isSafeInteger(content.audio.durationMs) || !Number.isSafeInteger(source.atMs) || source.atMs < 0 || source.atMs >= content.audio.durationMs) return
  const { passageStartMs: start, passageEndMs: end } = source
  if (start !== undefined || end !== undefined) {
    if (start === undefined || end === undefined || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
        start < 0 || start >= end || end > content.audio.durationMs) return
  }
  return content
}

export function matchesSavedPassage(item: SavedItem, passage?: KnowledgePassage): passage is KnowledgePassage {
  if (!passage || passage.id !== item.passageId || passage.contentId !== item.contentId || passage.versionId !== item.versionId) return false
  const content = catalogRepository.getContent(passage.contentId)
  const mediaId = passage.mediaId ?? (content?.versionId === passage.versionId ? content.audio?.id : undefined)
  return !item.mediaId || item.mediaId === mediaId
}

export function savedPassage(index: KnowledgeIndex | undefined, item: SavedItem) {
  const passage = index?.passages.find(p => p.id === item.passageId)
  return matchesSavedPassage(item, passage) ? passage : undefined
}
