import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { KnowledgeIndex, KnowledgePassage, KnowledgeRelation } from '@/types/knowledge'
import type { IngestedMeta } from '@/data/knowledge/ingestedCatalog'
import { mergeVideoKnowledge, validateIndex } from '../../local-r2/knowledge'

const base: KnowledgeIndex = JSON.parse(readFileSync('public/knowledge/index.json', 'utf8'))
const asset = { contentId: 'FIXTURE-VIDEO', versionId: 'FIXTURE-VIDEO-v1', audio: { durationMs: 18000 } } as IngestedMeta
const episode = { contentId: asset.contentId, versionId: asset.versionId, transcriptStatus: 'ai-corrected-unreviewed',
  transcriptModel: 'fixture', passageCount: 1 }
const passage: KnowledgePassage = { id: 'fixture-passage', contentId: asset.contentId, versionId: asset.versionId,
  startMs: 2000, endMs: 5000, text: 'Synthetic fixture', cues: [{ id: 'fixture-cue', startMs: 2000, endMs: 5000,
    text: 'Synthetic fixture', flagged: false }], needsReview: true, conceptIds: [] }
const a = base.passages[0]
const relation: KnowledgeRelation = { ...base.relations[0], id: 'fixture-relation', a: a.id, b: passage.id,
  aCueId: a.cues[0].id, bCueId: passage.cues[0].id, addedConceptIds: [], sharedConceptIds: [] }
const replacement = { ...base.relations[0], similarity: 0.1 }
const delivery = { ...base, episodes: [...base.episodes, episode], passages: [...base.passages, passage],
  relations: [replacement, relation, { ...relation, id: 'fixture-semantic-duplicate' }] }

it('preserves the public evidence and only adds explicitly admitted video knowledge', () => {
  const blocked = mergeVideoKnowledge(base, delivery, [])
  expect(blocked.index).toEqual(base)
  const { index, conflicts } = mergeVideoKnowledge(base, delivery, [asset])
  expect(index.passages.slice(0, base.passages.length)).toEqual(base.passages)
  expect(index.concepts).toEqual(base.concepts)
  expect(index.relations).toEqual([...base.relations, relation])
  expect(conflicts.relations).toEqual([replacement.id])
  expect(index.episodes.at(-1)).toEqual(episode)
  expect(index.passages.at(-1)?.mediaId).toBe('MA-FIXTURE-VIDEO')
})

it('rejects wrong editions, bounds and missing evidence references', () => {
  const invalid = (fields: Partial<KnowledgePassage>) => ({ ...delivery, passages: [...base.passages, { ...passage, ...fields }] })
  expect(() => validateIndex(invalid({ versionId: 'wrong' }), [asset])).toThrow('Invalid knowledge passage')
  expect(() => validateIndex(invalid({ endMs: 18001 }), [asset])).toThrow('Invalid knowledge passage')
  expect(() => validateIndex(invalid({ cues: [] }), [asset])).toThrow('Invalid knowledge relation')
})
