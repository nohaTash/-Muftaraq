import type { AuthoredCatalog } from '../../src/data/knowledge/ingestedCatalog'
import type { KnowledgeIndex, KnowledgePassage, KnowledgeRelation } from '../../src/types/knowledge'
import { originId } from './video-scenario.ts'

export const fixtureQuery = 'orchid rehearsal'
export const blockedQuery = 'unpublished zephyr provenance'
const blockedId = 'FIXTURE-EDITORIAL-ONLY'
const conceptId = 'fixture-orchid'

export function knowledgeScenario(base: KnowledgeIndex, catalog: AuthoredCatalog) {
  const passages: KnowledgePassage[] = []
  const episodes = catalog.entries.map((entry, i) => {
    const count = [205, 103, 57][i]
    const { contentId, versionId } = entry
    for (let j = 0; j < count; j++) {
      const first = j === 0
      const begin = first ? 1200 : 3500 + Math.floor((j - 1) * 14500 / (count - 1))
      const end = first ? 3500 : 3500 + Math.floor(j * 14500 / (count - 1))
      const text = first && contentId === originId ? 'Orchid rehearsal opens with a concrete stage cue.' :
        first ? 'A practical stage cue for the next performance.' : `Synthetic segment ${j + 1} for placement and coverage testing.`
      passages.push({ id: `${contentId}:fixture-${j}`, contentId, versionId, startMs: begin, endMs: end,
        cues: [{ id: `cue-${j}`, startMs: begin, endMs: end, text, flagged: false }], text, needsReview: true,
        conceptIds: first ? [conceptId] : [] })
    }
    return { contentId, versionId, passageCount: count, transcriptModel: 'synthetic',
      transcriptStatus: i === 2 ? 'ai-corrected-unreviewed' : 'automatic-unreviewed' }
  })
  const openings = passages.filter((p) => p.conceptIds.includes(conceptId))
  const origin = openings.find((p) => p.contentId === originId)!
  const targets = passages.filter((p) => p.contentId !== originId).slice(0, 25)
  const blocked: KnowledgePassage = { id: 'fixture-editorial-cue', contentId: blockedId, versionId: 'fixture-editorial-v1',
    startMs: 0, endMs: 3000, text: blockedQuery, needsReview: true, conceptIds: [],
    cues: [{ id: 'editorial-only', startMs: 0, endMs: 3000, text: blockedQuery, flagged: false }] }
  const relations: KnowledgeRelation[] = [...targets, blocked].map((target, i) => ({
    id: `fixture-video-relation-${i}`, a: origin.id, aCueId: origin.cues[0].id, b: target.id, bCueId: target.cues[0].id,
    type: 'complementary', reviewStatus: 'automatic-unreviewed', similarity: .8, nli: { entailment: .5, contradiction: .1 },
    sharedConceptIds: target.conceptIds, addedConceptIds: [],
    explanation: { en: 'The destination adds an example of a stage cue.', ar: 'يضيف المقطع مثالاً على إشارة مسرحية.' },
  }))
  const index: KnowledgeIndex = { ...base,
    episodes: [...base.episodes, ...episodes, { contentId: blockedId, versionId: blocked.versionId,
      passageCount: 1, transcriptStatus: 'automatic-unreviewed', transcriptModel: 'synthetic' }],
    passages: [...base.passages, ...passages, blocked],
    concepts: [...base.concepts, { id: conceptId, label: 'stage cue', passageIds: openings.map((p) => p.id), contentIds: openings.map((p) => p.contentId) }],
    relations: [...base.relations, ...relations],
  }
  return { index, knowledgeApproved: new Map(episodes.map(({ contentId, versionId }) => [contentId, versionId])) }
}
