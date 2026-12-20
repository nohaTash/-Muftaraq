import { isDeepStrictEqual } from 'node:util'
import type { IngestedMeta } from '../src/data/knowledge/ingestedCatalog'
import type { KnowledgeIndex, KnowledgeRelation } from '../src/types/knowledge'

function unique<T>(items: T[], key: (item: T) => string) {
  const result = new Map(items.map((item) => [key(item), item]))
  if (result.size !== items.length || [...result.keys()].some((id) => typeof id !== 'string' || !id)) throw new Error('Duplicate or missing knowledge identity')
  return result
}

function span(start: number, end: number, lower: number, upper: number) {
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && lower <= start && start < end && end <= upper
}

export function validateIndex(index: KnowledgeIndex, videos: readonly IngestedMeta[] = []) {
  if (index.schema !== 1) throw new Error('Unsupported knowledge schema')
  const episodes = unique(index.episodes, (episode) => episode.contentId)
  const passages = unique(index.passages, (passage) => passage.id)
  const concepts = unique(index.concepts, (concept) => concept.id)
  const assets = new Map(videos.map((entry) => [entry.contentId, entry]))
  const counts = new Map<string, number>()
  const cueIds = new Map<string, Set<string>>()
  for (const p of passages.values()) {
    const episode = episodes.get(p.contentId)
    const asset = assets.get(p.contentId)
    if (!episode || p.versionId !== episode.versionId || (asset && (asset.versionId !== p.versionId ||
        (p.mediaId && p.mediaId !== `MA-${p.contentId}`))) ||
        !span(p.startMs, p.endMs, 0, asset?.audio.durationMs ?? Infinity) || typeof p.text !== 'string' ||
        p.conceptIds.some((id) => !concepts.get(id)?.passageIds.includes(p.id))) throw new Error('Invalid knowledge passage')
    const used = cueIds.get(p.contentId) ?? new Set<string>()
    for (const cue of p.cues) {
      if (!cue.id || used.has(cue.id) || !span(cue.startMs, cue.endMs, p.startMs, p.endMs) || typeof cue.text !== 'string') {
        throw new Error('Invalid knowledge cue')
      }
      used.add(cue.id)
    }
    cueIds.set(p.contentId, used)
    counts.set(p.contentId, (counts.get(p.contentId) ?? 0) + 1)
  }
  for (const e of episodes.values()) {
    if (!e.versionId || e.passageCount !== (counts.get(e.contentId) ?? 0) || typeof e.transcriptStatus !== 'string') throw new Error('Invalid indexed episode')
  }
  for (const c of concepts.values()) {
    if (!c.label || c.passageIds.some((id) => !passages.get(id)?.conceptIds.includes(c.id)) ||
        c.contentIds.some((id) => !episodes.has(id))) throw new Error('Invalid knowledge concept')
  }
  for (const r of unique(index.relations, (relation) => relation.id).values()) {
    const a = passages.get(r.a)
    const b = passages.get(r.b)
    if (!a || !b || a.id === b.id || !['similar', 'complementary', 'different'].includes(r.type) ||
        !['automatic-unreviewed', 'reviewed'].includes(r.reviewStatus) ||
        (r.aCueId && !a.cues.some((cue) => cue.id === r.aCueId)) || (r.bCueId && !b.cues.some((cue) => cue.id === r.bCueId)) ||
        [...r.sharedConceptIds, ...r.addedConceptIds].some((id) => !concepts.has(id))) throw new Error('Invalid knowledge relation')
  }
}

const relationPair = ({ a, b, type }: KnowledgeRelation) => JSON.stringify([type, ...[a, b].sort()])

/** Preserve the installed audio index, then add evidence involving admitted video passages. */
export function mergeVideoKnowledge(base: KnowledgeIndex, delivery: KnowledgeIndex, videos: readonly IngestedMeta[]) {
  validateIndex(base)
  validateIndex(delivery, videos)
  const baseline = new Map(base.passages.map((p) => [p.id, p]))
  const assets = new Map(videos.map((entry) => [entry.contentId, entry]))
  const baselineEpisodes = new Set(base.episodes.map((episode) => episode.contentId))
  const admitted = new Map(delivery.episodes.filter((e) => assets.get(e.contentId)?.versionId === e.versionId &&
    !baselineEpisodes.has(e.contentId)).map((e) => [e.contentId, e]))
  const conflicts = { passages: [] as string[], concepts: [] as string[], relations: [] as string[], evidence: [] as string[] }
  for (const p of delivery.passages) {
    const old = baseline.get(p.id)
    if (old && !isDeepStrictEqual({ ...old, conceptIds: [] }, { ...p, conceptIds: [] })) conflicts.passages.push(p.id)
  }

  const added = delivery.passages.filter((p) => admitted.has(p.contentId))
  if (added.some((p) => baseline.has(p.id))) throw new Error('Video passage collides with public identity')
  const videoPassages = new Map(added.map((p) => [p.id, p]))
  const concepts = new Map(base.concepts.map((c) => [c.id, c]))
  const conceptsBlocked = new Set<string>()
  for (const c of delivery.concepts) {
    const existing = concepts.get(c.id)
    if (existing && existing.label !== c.label) {
      conflicts.concepts.push(c.id)
      conceptsBlocked.add(c.id)
      continue
    }
    const members = c.passageIds.map((id) => videoPassages.get(id)).filter((p) => p !== undefined)
    if (!members.length) continue
    concepts.set(c.id, {
      id: c.id, label: c.label,
      passageIds: [...existing?.passageIds ?? [], ...members.map((p) => p.id)],
      contentIds: [...new Set([...existing?.contentIds ?? [], ...members.map((p) => p.contentId)])],
    })
  }
  const relations = new Map(base.relations.map((r) => [r.id, r]))
  const pairs = new Set(base.relations.map(relationPair))
  for (const r of delivery.relations) {
    const old = relations.get(r.id)
    if (old) {
      if (!isDeepStrictEqual(old, r)) conflicts.relations.push(r.id)
      continue
    }
    if (!videoPassages.has(r.a) && !videoPassages.has(r.b)) continue
    if (![r.a, r.b].every((id) => videoPassages.has(id) || (baseline.has(id) && !conflicts.passages.includes(id)))) continue
    if ([...r.sharedConceptIds, ...r.addedConceptIds].some((id) => !concepts.has(id) || conceptsBlocked.has(id))) {
      conflicts.evidence.push(r.id)
      continue
    }
    const pair = relationPair(r)
    if (pairs.has(pair)) continue
    pairs.add(pair)
    relations.set(r.id, r)
  }
  const merged: KnowledgeIndex = {
    ...base,
    episodes: [...base.episodes, ...admitted.values()],
    passages: [...base.passages, ...added.map((p) => ({ ...p, mediaId: `MA-${p.contentId}`,
      conceptIds: p.conceptIds.filter((id) => concepts.has(id) && !conceptsBlocked.has(id)) }))],
    concepts: [...concepts.values()], relations: [...relations.values()],
  }
  validateIndex(merged, videos)
  return { index: merged, conflicts }
}
