import type { ForkPoint } from '../../src/types/branching'
import type { Bilingual, ContentSegment } from '../../src/types/media'

interface TranscriptEvidence {
  cueIds: readonly string[]
  startMs: number
  endMs: number
}

interface DraftSegment extends ContentSegment {
  versionId: string
  topic: Bilingual
  durationMs: number
  evidence: TranscriptEvidence
  reviewStatus: 'editorial-draft'
}

interface KnowledgeCandidate extends TranscriptEvidence {
  id: string
  contentId: string
  sourceVersionId: string
  segmentId: string
  segmentVersionId: string
  kind: 'topic' | 'concept' | 'idea' | 'example' | 'relationship'
  treatment: 'paraphrase' | 'editorial-interpretation' | 'suggested-relationship'
  title: Bilingual
  text: Bilingual
  transcriptExcerpt: string
  reviewStatus: 'candidate-unreviewed'
}

interface BranchRange extends TranscriptEvidence {
  id: string
  sourceContentId: string
  sourceVersionId: string
  mediaId: string
  title: Bilingual
  purpose: Bilingual
  durationMs: number
  returnAtMs: number
  contextNote: Bilingual
}

interface DraftFork extends Pick<ForkPoint, 'id' | 'atMs' | 'segmentId' | 'context' | 'defaultChoice'> {
  contentId: string
  versionId: string
  evidence: TranscriptEvidence
  reviewStatus: 'editorial-draft'
  options: readonly BranchRange[]
}

export interface EpisodeDraft {
  contentId: string
  sourceVersionId: string
  reviewVersionId: string
  mediaId: string
  durationMs: number
  publicationStatus: 'editorial-draft'
  segments: readonly DraftSegment[]
  knowledge: readonly KnowledgeCandidate[]
  forks: readonly DraftFork[]
}
