import type { Bilingual } from './media'

/**
 * Knowledge index produced offline by scripts/knowledge/build_index.py from real transcripts.
 * Passage and cue text is the verbatim automatic transcript — never rewritten or invented.
 */
export interface KnowledgeCue {
  id: string
  startMs: number
  endMs: number
  text: string
  /** Whisper flagged this cue (low confidence, possible repetition…). */
  flagged: boolean
}

export interface KnowledgePassage {
  id: string
  contentId: string
  versionId: string
  startMs: number
  endMs: number
  cues: KnowledgeCue[]
  text: string
  needsReview: boolean
  conceptIds: string[]
}

export interface KnowledgeConcept {
  id: string
  label: string
  passageIds: string[]
  contentIds: string[]
}

/** similar = says the same thing · complementary = adds to it · different = conflicting viewpoint. */
export type RelationType = 'similar' | 'complementary' | 'different'

export interface KnowledgeRelation {
  id: string
  type: RelationType
  a: string
  b: string
  /** The closest sentence in each passage — the evidence shown to the user. */
  aCueId?: string
  bCueId?: string
  cueSimilarity?: number
  similarity: number
  nli: { entailment: number; contradiction: number }
  sharedConceptIds: string[]
  addedConceptIds: string[]
  explanation: Bilingual
  reviewStatus: 'automatic-unreviewed' | 'reviewed'
}

export interface KnowledgeIndex {
  schema: 1
  generatedAt: string
  method: {
    passages: string
    embeddings: string
    nli: string
    thresholds: Record<string, number>
    reviewStatus: string
  }
  episodes: { contentId: string; versionId: string; passageCount: number; transcriptStatus: string; transcriptModel: string; transcribedThroughMs?: number }[]
  passages: KnowledgePassage[]
  concepts: KnowledgeConcept[]
  relations: KnowledgeRelation[]
}

// ------------------------------------------------------------------ personal memory (IndexedDB)

export type SavedKind = 'quote' | 'idea'

/** A user's saved knowledge. Quotes copy verbatim cue text with exact timing; ideas are the user's own words. */
export interface SavedItem {
  id: string
  kind: SavedKind
  contentId: string
  versionId: string
  passageId: string
  /** Listening session the item was saved in (journey summary). */
  sessionId: string | null
  startMs: number
  endMs: number
  /** Verbatim transcript text (quote) — automatic and unreviewed, labelled as such. */
  quote: string | null
  /** The user's own idea text (idea) or note on a quote. */
  note: string
  /** Prevents saving the same quote / idea twice (spec SM-07: deduplicate). */
  dedupeKey: string
  createdAt: string
  updatedAt: string
}

/** A relation the user actually opened — feeds "relations you discovered" in the journey summary. */
export interface Discovery {
  relationId: string
  discoveredAt: string
  via: 'explore' | 'player' | 'assistant' | 'suggestion' | 'knowledge'
}

export interface DismissedSuggestion {
  id: string
  dismissedAt: string
}
