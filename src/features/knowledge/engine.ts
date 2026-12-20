import type { ListeningInterval } from '@/types/listening'
import { coverageByMedia, coveredMs, intersectRanges } from '@/features/player/listeningMath'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { KnowledgeConcept, KnowledgeCue, KnowledgeIndex, KnowledgePassage, KnowledgeRelation, RelationType, SavedItem } from '@/types/knowledge'
import { tokens } from './arabic'
import { matchesSavedPassage } from './source'

/**
 * MUFTARAQ knowledge engine — pure functions over the offline index and the user's own data.
 * Nothing here generates text: every quote is a transcript cue, every timing comes from the index,
 * every explanation was assembled from measured evidence when the index was built.
 */

// ------------------------------------------------------------------ lookup tables (cached per index)
interface Lookup {
  passage: Map<string, KnowledgePassage>
  concept: Map<string, KnowledgeConcept>
  relationsByPassage: Map<string, KnowledgeRelation[]>
  byContent: Map<string, KnowledgePassage[]>
  bm25: { docs: Map<string, number>[]; lengths: number[]; avg: number; df: Map<string, number> }
}
const cache = new WeakMap<KnowledgeIndex, Lookup>()

export function lookup(index: KnowledgeIndex): Lookup {
  let l = cache.get(index)
  if (l) return l
  const relationsByPassage = new Map<string, KnowledgeRelation[]>()
  for (const r of index.relations) {
    for (const id of [r.a, r.b]) relationsByPassage.set(id, [...(relationsByPassage.get(id) ?? []), r])
  }
  const byContent = new Map<string, KnowledgePassage[]>()
  for (const p of index.passages) byContent.set(p.contentId, [...(byContent.get(p.contentId) ?? []), p])
  const docs = index.passages.map((p) => {
    const tf = new Map<string, number>()
    for (const t of tokens(p.text)) tf.set(t, (tf.get(t) ?? 0) + 1)
    return tf
  })
  const df = new Map<string, number>()
  for (const d of docs) for (const t of d.keys()) df.set(t, (df.get(t) ?? 0) + 1)
  const lengths = docs.map((d) => [...d.values()].reduce((a, b) => a + b, 0))
  l = {
    passage: new Map(index.passages.map((p) => [p.id, p])),
    concept: new Map(index.concepts.map((c) => [c.id, c])),
    relationsByPassage,
    byContent,
    bm25: { docs, lengths, df, avg: lengths.reduce((a, b) => a + b, 0) / Math.max(lengths.length, 1) },
  }
  cache.set(index, l)
  return l
}

export const otherEnd = (r: KnowledgeRelation, passageId: string) => (r.a === passageId ? r.b : r.a)

export function passageAt(index: KnowledgeIndex, contentId: string, ms: number, versionId?: string, mediaId?: string) {
  return lookup(index).byContent.get(contentId)?.find((p) => (!versionId || p.versionId === versionId) &&
    (!mediaId || !p.mediaId || p.mediaId === mediaId) && ms >= p.startMs && ms < p.endMs)
}

export function cueAt(passage: KnowledgePassage, ms: number): KnowledgeCue {
  return passage.cues.find((c) => ms >= c.startMs && ms < c.endMs) ?? passage.cues.findLast((c) => c.startMs <= ms) ?? passage.cues[0]
}

// ------------------------------------------------------------------ search (BM25)
export interface SearchHit {
  passage: KnowledgePassage
  score: number
  /** The cues that contain query words — the verbatim quote to show. */
  matchedCues: KnowledgeCue[]
  matchedTerms: string[]
  /** Share of the distinct query words this passage contains (exactly or as a near spelling). */
  queryCoverage: number
}

/** Edit distance with an early exit — used to forgive automatic-transcript misspellings. */
function editDistance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      rowMin = Math.min(rowMin, cur[j])
    }
    if (rowMin > max) return max + 1
    prev = cur
  }
  return prev[b.length]
}

/**
 * Query terms → index vocabulary. Exact terms weigh 1; near spellings (Whisper writes «وكيبيديا»
 * for «ويكيبيديا») weigh 0.7: 1 edit for words of 5+ letters, 2 edits for 8+.
 */
function expandTerms(vocabulary: Iterable<string>, query: string[]) {
  /** index word → { weight, the query word it stands for } */
  const terms = new Map<string, { weight: number; source: string }>()
  for (const term of query) terms.set(term, { weight: 1, source: term })
  for (const word of vocabulary) {
    if (terms.has(word)) continue
    for (const term of query) {
      const max = term.length >= 8 ? 2 : term.length >= 5 ? 1 : 0
      if (max && editDistance(term, word, max) <= max) {
        terms.set(word, { weight: 0.7, source: term })
        break
      }
    }
  }
  return terms
}

export function search(index: KnowledgeIndex, query: string, limit = 10): SearchHit[] {
  const q = [...new Set(tokens(query))]
  if (!q.length) return []
  const { bm25 } = lookup(index)
  const terms = expandTerms(bm25.df.keys(), q)
  const n = index.passages.length
  const k1 = 1.4
  const b = 0.75
  const hits: SearchHit[] = []
  index.passages.forEach((passage, i) => {
    const tf = bm25.docs[i]
    let score = 0
    const matchedTerms: string[] = []
    const covered = new Set<string>()
    for (const [term, { weight, source }] of terms) {
      const f = tf.get(term) ?? 0
      if (!f) continue
      matchedTerms.push(term)
      covered.add(source)
      const idf = Math.log(1 + (n - (bm25.df.get(term) ?? 0) + 0.5) / ((bm25.df.get(term) ?? 0) + 0.5))
      score += (weight * idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * bm25.lengths[i]) / bm25.avg))
    }
    if (!score) return
    const matchedCues = passage.cues.filter((cue) => tokens(cue.text).some((t) => matchedTerms.includes(t)))
    hits.push({ passage, score, matchedCues: matchedCues.length ? matchedCues.slice(0, 2) : passage.cues.slice(0, 1), matchedTerms, queryCoverage: covered.size / q.length })
  })
  return hits.toSorted((x, y) => y.score - x.score).slice(0, limit)
}

// ------------------------------------------------------------------ assistant
export interface AnswerGroup {
  contentId: string
  hits: SearchHit[]
}
export interface Comparison {
  relation: KnowledgeRelation
  from: KnowledgePassage
  to: KnowledgePassage
}
export type Answer =
  | { status: 'empty-question' }
  | { status: 'no-evidence'; searchedEpisodes: number; query: string }
  | {
      status: 'answered'
      query: string
      searchedEpisodes: number
      groups: AnswerGroup[]
      comparisons: Comparison[]
      relatedConcepts: KnowledgeConcept[]
    }

/**
 * Retrieval-based assistant: answers with the passages that actually discuss the question,
 * grouped by episode, plus the measured relations between them (agree / add / differ).
 */
export function answer(index: KnowledgeIndex, question: string): Answer {
  if (!tokens(question).length) return { status: 'empty-question' }
  const hits = search(index, question, 12)
  const best = hits[0]?.score ?? 0
  // Evidence must cover at least half of the question's words — one loosely similar word is not an answer.
  const kept = hits.filter((h) => h.score >= best * 0.35 && h.queryCoverage >= 0.5)
  if (!kept.length) return { status: 'no-evidence', searchedEpisodes: index.episodes.length, query: question }

  const groups = new Map<string, SearchHit[]>()
  for (const h of kept) {
    const list = groups.get(h.passage.contentId) ?? []
    if (list.length < 3) groups.set(h.passage.contentId, [...list, h])
  }
  const l = lookup(index)
  const keptIds = new Set(kept.map((h) => h.passage.id))
  const comparisons: Comparison[] = []
  const seen = new Set<string>()
  for (const h of kept) {
    for (const r of l.relationsByPassage.get(h.passage.id) ?? []) {
      if (seen.has(r.id)) continue
      const to = l.passage.get(otherEnd(r, h.passage.id))
      if (!to) continue
      // Inside the answer set, or one hop out to another episode.
      if (keptIds.has(to.id) || to.contentId !== h.passage.contentId) {
        seen.add(r.id)
        comparisons.push({ relation: r, from: h.passage, to })
      }
    }
  }
  const queryTerms = new Set(tokens(question))
  const conceptCount = new Map<string, number>()
  for (const h of kept) for (const c of h.passage.conceptIds) conceptCount.set(c, (conceptCount.get(c) ?? 0) + 1)
  const relatedConcepts = [...conceptCount.entries()]
    .toSorted((a, b) => b[1] - a[1])
    .map(([id]) => l.concept.get(id))
    .filter((c): c is KnowledgeConcept => Boolean(c) && !tokens(c!.label).every((t) => queryTerms.has(t)))
    .slice(0, 6)
  return {
    status: 'answered',
    query: question,
    searchedEpisodes: index.episodes.length,
    groups: [...groups.entries()].map(([contentId, list]) => ({ contentId, hits: list })),
    comparisons: comparisons.toSorted((a, b) => typeOrder[a.relation.type] - typeOrder[b.relation.type]).slice(0, 6),
    relatedConcepts,
  }
}
const typeOrder: Record<RelationType, number> = { different: 0, complementary: 1, similar: 2 }

// ------------------------------------------------------------------ what was actually heard
/** Fraction covered by the union of intervals on a single compatible media timeline. */
export function heardCoverage(index: KnowledgeIndex, intervals: readonly ListeningInterval[]) {
  const l = lookup(index)
  const coverage = new Map<string, number>()
  for (const { source, ranges } of coverageByMedia(intervals)) {
    const content = catalogRepository.getContent(source.contentId)
    if (content?.versionId === source.versionId && source.mediaId && source.mediaId !== content?.audio?.id) continue
    for (const p of l.byContent.get(source.contentId) ?? []) {
      if ((source.versionId && source.versionId !== p.versionId) || (p.mediaId && source.mediaId !== p.mediaId)) continue
      const overlap = coveredMs(intersectRanges(ranges, p.startMs, p.endMs))
      if (overlap > 0) coverage.set(p.id, Math.max(coverage.get(p.id) ?? 0, overlap / (p.endMs - p.startMs)))
    }
  }
  return coverage
}
export const HEARD = 0.5

// ------------------------------------------------------------------ personal memory links
export interface MemoryLink {
  item: SavedItem
  reason: 'same-moment' | 'shared-concepts' | 'relation'
  concepts: KnowledgeConcept[]
  relation?: KnowledgeRelation
}

/** Links a saved item to the user's other saved items through the content itself. */
export function memoryLinks(index: KnowledgeIndex, item: SavedItem, all: readonly SavedItem[]): MemoryLink[] {
  const l = lookup(index)
  const mine = l.passage.get(item.passageId)
  if (!matchesSavedPassage(item, mine)) return []
  const links: MemoryLink[] = []
  for (const other of all) {
    if (other.id === item.id) continue
    const theirs = l.passage.get(other.passageId)
    if (!matchesSavedPassage(other, theirs)) continue
    if (theirs.id === mine.id) {
      links.push({ item: other, reason: 'same-moment', concepts: [] })
      continue
    }
    const relation = (l.relationsByPassage.get(mine.id) ?? []).find((r) => otherEnd(r, mine.id) === theirs.id)
    const concepts = mine.conceptIds.filter((c) => theirs.conceptIds.includes(c)).map((c) => l.concept.get(c)!).filter(Boolean)
    if (relation) links.push({ item: other, reason: 'relation', concepts, relation })
    else if (concepts.length) links.push({ item: other, reason: 'shared-concepts', concepts })
  }
  return links.toSorted((a, b) => rank(b) - rank(a))
}
const rank = (link: MemoryLink) => (link.reason === 'relation' ? 3 : link.reason === 'same-moment' ? 2 : 1) * 10 + link.concepts.length

// ------------------------------------------------------------------ next idea (feature 8)
export interface Suggestion {
  id: string
  relation: KnowledgeRelation
  /** What the user heard or saved. */
  from: KnowledgePassage
  /** The idea they have not reached yet. */
  to: KnowledgePassage
  fromSaved: boolean
  score: number
}

const typeWeight: Record<RelationType, number> = { different: 1.25, complementary: 1.15, similar: 0.8 }

/**
 * "The next step in your knowledge": from passages the user actually heard (≥ 50 %) or saved,
 * follow measured relations to passages they have not heard yet. Different viewpoints and
 * complementary ideas rank above repetitions; saved ideas count more than passive listening.
 */
export function suggestNext(
  index: KnowledgeIndex,
  coverage: ReadonlyMap<string, number>,
  saved: readonly SavedItem[],
  dismissed: ReadonlySet<string>,
  limit = 3,
): Suggestion[] {
  const l = lookup(index)
  const savedPassages = new Set(saved.filter((s) => matchesSavedPassage(s, l.passage.get(s.passageId))).map((s) => s.passageId))
  const seeds = new Set([...[...coverage].filter(([, c]) => c >= HEARD).map(([id]) => id), ...savedPassages])
  const best = new Map<string, Suggestion>()
  for (const seed of seeds) {
    for (const relation of l.relationsByPassage.get(seed) ?? []) {
      const toId = otherEnd(relation, seed)
      if (seeds.has(toId) || (coverage.get(toId) ?? 0) >= HEARD) continue
      const id = `s:${relation.id}:${toId}`
      if (dismissed.has(id)) continue
      const from = l.passage.get(seed)!
      const to = l.passage.get(toId)!
      const fromSaved = savedPassages.has(seed)
      const score = typeWeight[relation.type] * relation.similarity * (fromSaved ? 1.5 : 1)
      const current = best.get(toId)
      if (!current || current.score < score) best.set(toId, { id, relation, from, to, fromSaved, score })
    }
  }
  return [...best.values()].toSorted((a, b) => b.score - a.score).slice(0, limit)
}

// ------------------------------------------------------------------ readable transcript lines
export interface TranscriptLine {
  id: string
  startMs: number
  endMs: number
  text: string
  cues: KnowledgeCue[]
  flagged: boolean
}

const SENTENCE_END = /[.!?؟]\s*$/

/**
 * Whisper cues are often 2–4 words. Readers need whole thoughts, so consecutive cues are joined into
 * lines of ~12–30 words, ending at sentence punctuation or a natural pause in speech. Text stays verbatim.
 */
export function transcriptLines(cues: readonly KnowledgeCue[], minWords = 12, maxWords = 30, maxMs = 22_000): TranscriptLine[] {
  const lines: TranscriptLine[] = []
  let current: KnowledgeCue[] = []
  let words = 0
  const flush = () => {
    if (!current.length) return
    lines.push({
      id: current[0].id,
      startMs: current[0].startMs,
      endMs: current.at(-1)!.endMs,
      text: current.map((c) => c.text.trim()).join(' '),
      cues: current,
      flagged: current.some((c) => c.flagged),
    })
    current = []
    words = 0
  }
  cues.forEach((cue, i) => {
    current.push(cue)
    words += cue.text.trim().split(/\s+/).length
    const next = cues[i + 1]
    const gap = next ? next.startMs - cue.endMs : Infinity
    const duration = cue.endMs - current[0].startMs
    const thoughtEnds = SENTENCE_END.test(cue.text) || gap >= 700
    if ((words >= minWords && thoughtEnds) || words >= maxWords || duration >= maxMs || (gap >= 2_000 && words >= 4)) flush()
  })
  flush()
  return lines
}

export function lineAt(lines: readonly TranscriptLine[], ms: number) {
  return lines.find((l) => ms >= l.startMs && ms < l.endMs) ?? lines.findLast((l) => l.startMs <= ms)
}

/** Lines of one content, cached per index. */
const linesCache = new WeakMap<KnowledgeIndex, Map<string, TranscriptLine[]>>()
export function contentLines(index: KnowledgeIndex, contentId: string, versionId: string, mediaId?: string) {
  let byContent = linesCache.get(index)
  if (!byContent) linesCache.set(index, (byContent = new Map()))
  const key = `${contentId}@${versionId}@${mediaId ?? ''}`
  let lines = byContent.get(key)
  if (!lines) {
    const cues = (lookup(index).byContent.get(contentId) ?? [])
      .filter((p) => p.versionId === versionId && (!mediaId || !p.mediaId || p.mediaId === mediaId)).flatMap((p) => p.cues)
    byContent.set(key, (lines = transcriptLines(cues)))
  }
  return lines
}
