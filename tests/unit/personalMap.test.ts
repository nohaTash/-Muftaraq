import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { KnowledgeIndex, SavedItem } from '@/types/knowledge'
import type { ListeningInterval } from '@/types/listening'
import type { PersonalKnowledge } from '@/features/knowledge/useKnowledge'
import { contentLines, passageAt } from '@/features/knowledge/engine'
import { projectPersonalMap } from '@/features/knowledge/personalMap'
import { passageSource, resolveKnowledgeSource, savedPassage, savedSource } from '@/features/knowledge/source'

const index = JSON.parse(readFileSync('public/knowledge/index.json', 'utf8')) as KnowledgeIndex
const relation = index.relations[0]
const source = index.passages.find((p) => p.id === relation.b)!
const now = '2026-12-16T00:00:00Z'
const save: SavedItem = {
  id: 'save', kind: 'idea', contentId: source.contentId, versionId: source.versionId, mediaId: 'MA-CC-WMEG-02',
  passageId: source.id, sessionId: null, startMs: source.startMs, endMs: source.endMs, captureMs: source.startMs + 505,
  quote: null, note: 'A note', dedupeKey: 'save', createdAt: now, updatedAt: now,
}
const blank: PersonalKnowledge = { saved: [], intervals: [], discoveries: [], dismissed: new Set<string>() }
const heard: ListeningInterval = {
  sessionId: 'session', contentId: source.contentId, versionId: source.versionId, mediaId: 'MA-CC-WMEG-02',
  startMs: source.startMs, endMs: source.endMs, wallMs: source.endMs - source.startMs, recordedAt: now,
}

describe('knowledge source and map', () => {
  it('resolves the exact scope, preserves old anchors and rejects stale or invalid identities', () => {
    const ref = passageSource(source)
    const content = resolveKnowledgeSource(ref)!
    expect(content.audio.id).toBe('MA-CC-WMEG-02')
    expect(resolveKnowledgeSource(ref, () => ({ ...content, audio: { ...content.audio, rights: 'unconfirmed' } }))).toBeUndefined()
    expect(resolveKnowledgeSource(ref, () => ({ ...content, audio: { ...content.audio, available: false } }))).toBeUndefined()
    expect(resolveKnowledgeSource({ ...ref, versionId: 'other' })).toBeUndefined()
    expect(resolveKnowledgeSource({ ...ref, mediaId: 'other' })).toBeUndefined()
    expect(resolveKnowledgeSource({ ...ref, atMs: -1 })).toBeUndefined()
    expect(resolveKnowledgeSource({ ...ref, passageEndMs: source.startMs })).toBeUndefined()
    expect(savedPassage(index, { ...save, versionId: 'other' })).toBeUndefined()
    expect(savedSource(save).atMs).toBe(save.captureMs)
    expect(savedSource({ ...save, captureMs: undefined, mediaId: undefined }).atMs).toBe(save.startMs)
    const anotherAsset = { ...index, passages: [{ ...source, mediaId: 'other' }] }
    expect(passageAt(anotherAsset, source.contentId, source.startMs, source.versionId, ref.mediaId)).toBeUndefined()
    expect(contentLines(anotherAsset, source.contentId, source.versionId, ref.mediaId)).toEqual([])
  })

  it('projects recorded activity independently, without duplicates or stale sources', () => {
    expect(projectPersonalMap(index, blank, []).personalIds.size).toBe(0)
    const opened = { relationId: relation.id, discoveredAt: now, via: 'explore' as const }
    const other = { relationId: 'missing', discoveredAt: now, via: 'explore' as const }
    const projection = projectPersonalMap(index, { ...blank, saved: [save], intervals: [heard, heard], discoveries: [opened, other] }, [])
    expect(projection.evidence.get(source.id)).toEqual(new Set(['heard', 'saved', 'opened']))
    expect(projection.opened).toEqual(new Set([relation.id]))
    expect(projection.personalIds.size).toBe(2)
    const withoutSave = projectPersonalMap(index, { ...blank, intervals: [heard] }, [])
    expect(withoutSave.evidence.get(source.id)).toEqual(new Set(['heard']))
    expect(withoutSave.suggested.has(relation.id)).toBe(true)
    expect(withoutSave.opened.size).toBe(0)
    const stale = projectPersonalMap(index, { ...blank, saved: [{ ...save, versionId: 'other' }], intervals: [{ ...heard, mediaId: 'wrong' }] }, [])
    expect(stale.evidence.size).toBe(0)
  })
})
