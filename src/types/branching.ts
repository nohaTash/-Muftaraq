import type { Bilingual, MediaAsset, MediaIdentity } from './media'
import type { ListeningMode } from './listening'

export interface BranchClip {
  id: string
  title: Bilingual
  media: MediaAsset
  /** Older intra-content graphs are resolved against their original version's assets. */
  source?: MediaIdentity
  startMs: number
  endMs: number
  restricted?: boolean
}

export type BranchPath = { clips: readonly BranchClip[] } & (
  | { kind: 'return'; returnAtMs: number }
  | { kind: 'divergent' }
)

export interface ForkOption {
  id: string
  title: Bilingual
  purpose: Bilingual
  path: BranchPath
  deferEligible?: boolean
}

export type ForkChoice = 'continue' | 'defer' | { optionId: string }

export interface ForkPoint {
  id: string
  atMs: number
  segmentId: string
  /** An optional editorial chapter association, independent of the playback anchor. */
  contextSegmentId?: string
  context: Bilingual
  options: readonly ForkOption[]
  defaultChoice: Exclude<ForkChoice, 'defer'>
  decisionSeconds?: DecisionSeconds
  autoDefer?: boolean
}

export interface BranchGraph {
  contentId: string
  versionId: string
  forks: readonly ForkPoint[]
}

export const DECISION_SECONDS = [5, 10, 15, 30, 60, null] as const
export type DecisionSeconds = (typeof DECISION_SECONDS)[number]

export interface ForkEncounter {
  id: string
  forkId: string
  remainingMs: number | null
  suspended: boolean
}

export interface ForkDecision {
  encounterId: string
  forkId: string
  choice: ForkChoice
  reason: 'manual' | 'timeout' | 'mode-switch'
}

export interface ActiveBranch {
  forkId: string
  optionId: string
  clipIndex: number
  returnAfterClip: boolean
  deferredId?: string
}

export interface BranchSession {
  mode: ListeningMode
  pending: ForkEncounter | null
  decisions: readonly ForkDecision[]
  active: ActiveBranch | null
  pathCompleted: boolean
  unavailable: boolean
  /** Explicit permission to remember this session's branch context on this device. */
  remember: boolean
  /** Session-only permission to automatically defer eligible options. */
  autoDefer: boolean
}

export interface BranchCheckpoint {
  sessionId: string
  contentId: string
  versionId: string
  originalMs: number
  positionMs: number
  rate: number
  branch: BranchSession
}

export interface HeardRange {
  startMs: number
  endMs: number
}

export interface DeferredOptionProgress {
  optionId: string
  clipIndex: number
  positionMs: number | null
  heard: Record<string, HeardRange[]>
  status: 'unstarted' | 'partial' | 'completed'
}

export interface DeferredFork {
  id: string
  contentId: string
  versionId: string
  forkId: string
  originSessionId: string
  origin: 'explicit' | 'automatic'
  dismissed: boolean
  options: DeferredOptionProgress[]
}
