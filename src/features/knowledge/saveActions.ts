import { knowledgeRepository, type SaveResult } from '@/services/repositories/knowledgeRepository'
import type { KnowledgeIndex, SavedItem } from '@/types/knowledge'
import { normalizeArabic } from './arabic'
import { contentLines, lineAt, passageAt } from './engine'
import { useKnowledgeRevision } from './useKnowledge'

export type SaveOutcome = SaveResult | { status: 'no-transcript' }

/**
 * Save the sentence being said at `originalMs` (quote) or the user's own idea anchored to that moment.
 * The quote text is copied verbatim from the transcript cue; its timing is the cue's timing.
 */
export async function saveAtMoment(
  index: KnowledgeIndex,
  target: { contentId: string; versionId: string; originalMs: number; sessionId?: string | null },
  kind: SavedItem['kind'],
  note = '',
): Promise<SaveOutcome> {
  const passage = passageAt(index, target.contentId, target.originalMs)
  if (!passage || passage.versionId !== target.versionId) return { status: 'no-transcript' }
  // The whole readable line (a complete thought), not a 3-word cue.
  const cue = lineAt(contentLines(index, target.contentId, target.versionId), target.originalMs)!
  const now = new Date().toISOString()
  const idea = note.trim()
  const item: SavedItem = {
    id: crypto.randomUUID(),
    kind,
    contentId: passage.contentId,
    versionId: passage.versionId,
    passageId: passage.id,
    sessionId: target.sessionId ?? null,
    startMs: kind === 'quote' ? cue.startMs : passage.startMs,
    endMs: kind === 'quote' ? cue.endMs : passage.endMs,
    quote: kind === 'quote' ? cue.text : null,
    note: idea,
    dedupeKey: kind === 'quote' ? `quote:${passage.versionId}:${cue.id}` : `idea:${passage.versionId}:${passage.id}:${normalizeArabic(idea)}`,
    createdAt: now,
    updatedAt: now,
  }
  const result = await knowledgeRepository.save(item)
  useKnowledgeRevision.getState().bump()
  return result
}

/**
 * A personal note at the current moment. Works with or without a transcript: when the moment
 * is indexed the note is anchored to its passage (so it links to related knowledge), otherwise
 * to the exact time only.
 */
export async function saveNoteAtMoment(
  index: KnowledgeIndex | undefined,
  target: { contentId: string; versionId: string; originalMs: number; sessionId?: string | null },
  text: string,
): Promise<SaveResult> {
  const note = text.trim()
  const passage = index ? passageAt(index, target.contentId, target.originalMs) : undefined
  const anchored = passage && passage.versionId === target.versionId ? passage : undefined
  const now = new Date().toISOString()
  const second = Math.floor(target.originalMs / 1000)
  const result = await knowledgeRepository.save({
    id: crypto.randomUUID(),
    kind: 'idea',
    contentId: target.contentId,
    versionId: target.versionId,
    passageId: anchored?.id ?? '',
    sessionId: target.sessionId ?? null,
    startMs: anchored ? anchored.startMs : second * 1000,
    endMs: anchored ? anchored.endMs : second * 1000,
    quote: null,
    note,
    dedupeKey: `idea:${target.versionId}:${second}:${normalizeArabic(note)}`,
    createdAt: now,
    updatedAt: now,
  })
  useKnowledgeRevision.getState().bump()
  return result
}
