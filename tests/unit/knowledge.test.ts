import { IDBFactory } from 'fake-indexeddb'
import { normalizeArabic, tokens } from '@/features/knowledge/arabic'
import { answer, heardCoverage, memoryLinks, passageAt, cueAt, search, suggestNext } from '@/features/knowledge/engine'
import { resetDatabaseConnection } from '@/services/db/database'
import { knowledgeRepository } from '@/services/repositories/knowledgeRepository'
import type { KnowledgeIndex, KnowledgePassage, SavedItem } from '@/types/knowledge'
import type { ListeningInterval } from '@/types/listening'

/* TEST-ONLY fixture: a tiny index shaped like public/knowledge/index.json. Never shipped to the app. */
const passage = (id: string, contentId: string, startMs: number, text: string, conceptIds: string[]): KnowledgePassage => ({
  id, contentId, versionId: `${contentId}-v1`, startMs, endMs: startMs + 30_000, text, needsReview: false, conceptIds,
  cues: [
    { id: `${id}-c1`, startMs, endMs: startMs + 15_000, text: text.split(' . ')[0], flagged: false },
    { id: `${id}-c2`, startMs: startMs + 15_000, endMs: startMs + 30_000, text: text.split(' . ')[1] ?? '', flagged: false },
  ],
})
const index: KnowledgeIndex = {
  schema: 1, generatedAt: '2026-12-14T00:00:00Z',
  method: { passages: '', embeddings: '', nli: '', thresholds: {}, reviewStatus: 'automatic-unreviewed' },
  episodes: [
    { contentId: 'A', versionId: 'A-v1', passageCount: 2, transcriptStatus: 'automatic-unreviewed', transcriptModel: 'test' },
    { contentId: 'B', versionId: 'B-v1', passageCount: 2, transcriptStatus: 'automatic-unreviewed', transcriptModel: 'test' },
  ],
  passages: [
    passage('A:p001', 'A', 0, 'المصادر الموثوقة مهمة في الموسوعة . نراجع المراجع قبل النشر', ['c:sources']),
    passage('A:p002', 'A', 30_000, 'التصوير الحر يضيف صورا للمقالات . نرفع الصور إلى كومنز', ['c:photos']),
    passage('B:p001', 'B', 0, 'التحقق من المصادر يحمي المقالة من الأخطاء . ونستخدم أدوات المراجعة', ['c:sources', 'c:tools']),
    passage('B:p002', 'B', 30_000, 'الذكاء الاصطناعي يكتب مسودات سريعة . لكن الإنسان يراجعها', ['c:ai']),
  ],
  concepts: [
    { id: 'c:sources', label: 'المصادر', passageIds: ['A:p001', 'B:p001'], contentIds: ['A', 'B'] },
    { id: 'c:photos', label: 'الصور', passageIds: ['A:p002'], contentIds: ['A'] },
    { id: 'c:tools', label: 'أدوات', passageIds: ['B:p001'], contentIds: ['B'] },
    { id: 'c:ai', label: 'الذكاء الاصطناعي', passageIds: ['B:p002'], contentIds: ['B'] },
  ],
  relations: [
    {
      id: 'r:A:p001~B:p001', type: 'complementary', a: 'A:p001', b: 'B:p001', similarity: 0.71,
      nli: { entailment: 0.2, contradiction: 0.1 }, sharedConceptIds: ['c:sources'], addedConceptIds: ['c:tools'],
      explanation: { ar: 'تكمّل', en: 'complements' }, reviewStatus: 'automatic-unreviewed',
    },
  ],
}

describe('Arabic normalisation', () => {
  it('unifies alef/ya/ta marbuta, strips diacritics, tatweel and articles', () => {
    expect(normalizeArabic('إِنَّ المـــصادرَ مُهِمَّة')).toBe('ان المصادر مهمه')
    expect(tokens('والمصادر في الموسوعة')).toEqual(['مصادر', 'موسوعه'])
  })
})

describe('retrieval', () => {
  it('finds the passages and the exact cues that contain the words', () => {
    const [first] = search(index, 'المصادر')
    expect(['A:p001', 'B:p001']).toContain(first.passage.id)
    expect(first.matchedCues[0].text).toMatch(/المصادر/)
  })

  it('locates the passage and cue at a playback moment', () => {
    const p = passageAt(index, 'A', 20_000)!
    expect(p.id).toBe('A:p001')
    expect(cueAt(p, 20_000).id).toBe('A:p001-c2')
  })
})

describe('assistant', () => {
  it('answers from several episodes with verbatim cues and the measured relation between them', () => {
    const result = answer(index, 'ما أهمية المصادر؟')
    expect(result.status).toBe('answered')
    if (result.status !== 'answered') return
    expect(result.groups.map((g) => g.contentId).sort()).toEqual(['A', 'B'])
    expect(result.comparisons[0].relation.type).toBe('complementary')
    expect(result.searchedEpisodes).toBe(2)
  })

  it('refuses to answer when the episodes say nothing about it', () => {
    expect(answer(index, 'أسعار الذهب اليوم').status).toBe('no-evidence')
    expect(answer(index, 'ما هو').status).toBe('empty-question')
  })
})

describe('next idea (feature 8)', () => {
  const heardA1: ListeningInterval = { sessionId: 's', contentId: 'A', startMs: 0, endMs: 25_000, wallMs: 25_000, recordedAt: '' }

  it('suggests the related idea in another episode that the user has not heard, with its relation', () => {
    const coverage = heardCoverage(index, [heardA1])
    expect(coverage.get('A:p001')).toBeCloseTo(25 / 30)
    const [s] = suggestNext(index, coverage, [], new Set())
    expect(s.from.id).toBe('A:p001')
    expect(s.to.id).toBe('B:p001')
    expect(s.relation.type).toBe('complementary')
  })

  it('never suggests what was already heard, and respects dismissals', () => {
    const both = heardCoverage(index, [heardA1, { ...heardA1, contentId: 'B' }])
    expect(suggestNext(index, both, [], new Set())).toEqual([])
    const coverage = heardCoverage(index, [heardA1])
    const [s] = suggestNext(index, coverage, [], new Set())
    expect(suggestNext(index, coverage, [], new Set([s.id]))).toEqual([])
  })

  it('ignores branch intervals and passages heard less than half', () => {
    const partial = heardCoverage(index, [{ ...heardA1, endMs: 10_000 }])
    expect(suggestNext(index, partial, [], new Set())).toEqual([])
    const branch = heardCoverage(index, [{ ...heardA1, branch: { forkId: 'f', optionId: 'o', clipId: 'c', assetId: 'm' } }])
    expect(branch.size).toBe(0)
  })
})

const saved = (id: string, passageId: string, contentId: string, extra: Partial<SavedItem> = {}): SavedItem => ({
  id, kind: 'quote', contentId, versionId: `${contentId}-v1`, passageId, sessionId: 's', startMs: 0, endMs: 1000,
  quote: 'نص', note: '', dedupeKey: `quote:${id}`, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', ...extra,
})

describe('personal memory links', () => {
  it('links saved items across episodes through relations and shared concepts', () => {
    const a = saved('1', 'A:p001', 'A')
    const b = saved('2', 'B:p001', 'B')
    const c = saved('3', 'A:p002', 'A')
    const links = memoryLinks(index, a, [a, b, c])
    expect(links).toHaveLength(1)
    expect(links[0]).toMatchObject({ reason: 'relation', item: { id: '2' } })
    expect(links[0].concepts.map((x) => x.id)).toEqual(['c:sources'])
  })
})

describe('knowledge repository (IndexedDB)', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory()
    resetDatabaseConnection()
  })

  it('saves once per dedupe key, edits notes, removes and restores', async () => {
    const item = saved('x', 'A:p001', 'A')
    expect((await knowledgeRepository.save(item)).status).toBe('saved')
    expect((await knowledgeRepository.save({ ...item, id: 'y' })).status).toBe('duplicate')
    await knowledgeRepository.updateNote('x', 'ملاحظتي')
    expect((await knowledgeRepository.listSaved())[0].note).toBe('ملاحظتي')
    await knowledgeRepository.remove('x')
    expect(await knowledgeRepository.listSaved()).toEqual([])
    await knowledgeRepository.restore(item)
    expect(await knowledgeRepository.listSaved()).toHaveLength(1)
  })

  it('records each discovered relation once and keeps dismissals', async () => {
    await knowledgeRepository.recordDiscovery('r1', 'explore')
    await knowledgeRepository.recordDiscovery('r1', 'player')
    const list = await knowledgeRepository.listDiscoveries()
    expect(list).toHaveLength(1)
    expect(list[0].via).toBe('explore')
    await knowledgeRepository.dismissSuggestion('s1')
    expect((await knowledgeRepository.listDismissed()).map((d) => d.id)).toEqual(['s1'])
  })
})

describe('readable transcript lines', () => {
  const cue = (i: number, text: string, gapAfter = 100) => ({ id: `c${i}`, startMs: i * 2000, endMs: i * 2000 + 2000 - gapAfter, text, flagged: false })
  it('joins 2–4 word cues into whole thoughts, verbatim, ending at punctuation', async () => {
    const { transcriptLines } = await import('@/features/knowledge/engine')
    const cues = [
      cue(0, 'ليش كثير من الناس'), cue(1, 'يعني الصدق ما'), cue(2, 'نفس تقيل عليه'), cue(3, 'نحن في العيادة عندنا مثلاً.'),
      cue(4, 'نعطي الناس جداول'), cue(5, 'يكتبون ويعبون'),
    ]
    const lines = transcriptLines(cues)
    expect(lines[0].text).toBe('ليش كثير من الناس يعني الصدق ما نفس تقيل عليه نحن في العيادة عندنا مثلاً.')
    expect(lines[0].startMs).toBe(0)
    expect(lines[0].cues).toHaveLength(4)
    expect(lines.flatMap((l) => l.cues).map((c) => c.id)).toEqual(cues.map((c) => c.id)) // nothing lost or reordered
  })
})
