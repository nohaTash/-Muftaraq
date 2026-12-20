import { getBranchGraph, resolveClipSource } from '@/features/branching/branchingEngine'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { DeferredFork } from '@/types/branching'
import type { KnowledgeIndex } from '@/types/knowledge'
import { heardCoverage, lookup, suggestNext } from './engine'
import { passageSource, resolveKnowledgeSource, savedPassage } from './source'
import type { PersonalKnowledge } from './useKnowledge'

export type MapEvidence = 'heard' | 'saved' | 'opened' | 'suggested' | 'deferred'
export type MapMode = 'personal' | 'expand' | 'complete'

export function projectPersonalMap(index: KnowledgeIndex, personal: PersonalKnowledge, deferred: readonly DeferredFork[], suggestionsAvailable = true) {
  const l = lookup(index)
  const evidence = new Map<string, Set<MapEvidence>>()
  const opened = new Set<string>()
  const suggested = new Set<string>()
  const valid = new Set(index.passages.filter((passage) => resolveKnowledgeSource(passageSource(passage))).map((passage) => passage.id))
  function mark(id: string, state: MapEvidence) {
    if (!valid.has(id)) return
    const flags = evidence.get(id) ?? new Set<MapEvidence>()
    flags.add(state)
    evidence.set(id, flags)
  }

  const coverage = heardCoverage(index, personal.intervals.filter((interval) => interval.versionId && interval.mediaId))
  for (const [id, fraction] of coverage) if (fraction > 0) mark(id, 'heard')
  for (const item of personal.saved) {
    const passage = savedPassage(index, item)
    if (passage) mark(passage.id, 'saved')
  }
  const discoveredIds = new Set(personal.discoveries.map(({ relationId }) => relationId))
  for (const relation of index.relations) {
    if (!discoveredIds.has(relation.id) || !valid.has(relation.a) || !valid.has(relation.b)) continue
    opened.add(relation.id)
    mark(relation.a, 'opened')
    mark(relation.b, 'opened')
  }

  for (const record of deferred) {
    if (record.dismissed) continue
    const origin = catalogRepository.getContent(record.contentId)
    if (origin?.versionId !== record.versionId) continue
    const fork = getBranchGraph(origin)?.forks.find(({ id }) => id === record.forkId)
    for (const progress of record.options) {
      if (progress.status === 'completed') continue
      const option = fork?.options.find(({ id, deferEligible }) => id === progress.optionId && deferEligible !== false)
      const clip = option?.path.clips[progress.clipIndex]
      const source = clip && resolveClipSource(origin, clip)
      if (!source || source.content.audio?.id !== source.media.id || !clip) continue
      const atMs = progress.positionMs ?? clip.startMs
      const passage = l.byContent.get(source.content.id)?.find((p) => p.versionId === source.identity.versionId &&
        (!p.mediaId || p.mediaId === source.identity.mediaId) && p.startMs <= atMs && atMs < p.endMs)
      if (passage) mark(passage.id, 'deferred')
    }
  }
  // Suggestion seeds keep the existing minimum of half a passage heard or an explicit save.
  const compatibleIndex = { ...index, relations: index.relations.filter((r) => valid.has(r.a) && valid.has(r.b)) }
  const personalIds = new Set(evidence.keys())
  for (const suggestion of suggestionsAvailable ? suggestNext(compatibleIndex, coverage, personal.saved, personal.dismissed, Infinity) : []) {
    if (opened.has(suggestion.relation.id)) continue
    suggested.add(suggestion.relation.id)
    mark(suggestion.to.id, 'suggested')
  }
  return { evidence, personalIds, opened, suggested }
}
