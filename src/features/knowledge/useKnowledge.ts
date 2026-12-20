import { useEffect, useState } from 'react'
import { knowledgeRepository } from '@/services/repositories/knowledgeRepository'
import type { Discovery, KnowledgeIndex, SavedItem } from '@/types/knowledge'
import type { ListeningInterval } from '@/types/listening'
import { audioEngine } from '@/features/player/audioEngine'
import { usePlayer } from '@/features/player/playerStore'
import { usePreferences } from '@/stores/preferencesStore'
import { useKnowledgeRevision } from '@/stores/knowledgeRevision'

// ------------------------------------------------------------------ the offline index
let indexPromise: Promise<KnowledgeIndex> | null = null

/** Fetches public/knowledge/index.json once per page load. */
export function loadKnowledgeIndex() {
  // A git-ignored index.local.json (includes local-only media) wins on this machine; otherwise the public index.
  const fetchIndex = (url: string) =>
    fetch(url).then((response) => {
      if (!response.ok || !response.headers.get('content-type')?.includes('json')) throw new Error(`index ${response.status}`)
      return response.json().then((index: KnowledgeIndex) => {
        if (index?.schema !== 1 || ![index.episodes, index.passages, index.concepts, index.relations].every(Array.isArray)) {
          throw new Error('Invalid knowledge index')
        }
        return index
      })
    })
  const reviewPath = import.meta.env.DEV && import.meta.env.MODE === 'local-r2-review' ? '/__muftaraq/knowledge' :
    import.meta.env.DEV && import.meta.env.MODE === 'local-media-review' ? '/knowledge/index.local.json' : undefined
  indexPromise ??= (reviewPath ? fetchIndex(reviewPath).catch(() => fetchIndex('/knowledge/index.json')) : fetchIndex('/knowledge/index.json'))
    .catch((error) => {
      indexPromise = null // allow retry
      throw error
    })
  return indexPromise
}

export type IndexState = { status: 'loading' } | { status: 'error'; retry: () => void } | { status: 'ready'; index: KnowledgeIndex }

export function useKnowledgeIndex(): IndexState {
  const [state, setState] = useState<IndexState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let alive = true
    loadKnowledgeIndex()
      .then((index) => alive && setState({ status: 'ready', index }))
      .catch(() => alive && setState({ status: 'error', retry: () => { setState({ status: 'loading' }); setAttempt((n) => n + 1) } }))
    return () => {
      alive = false
    }
  }, [attempt])
  return state
}

// ------------------------------------------------------------------ personal data (IndexedDB)
export interface PersonalKnowledge {
  saved: SavedItem[]
  discoveries: Discovery[]
  dismissed: Set<string>
  intervals: ListeningInterval[]
}

export type PersonalState = { status: 'loading' } | ({ status: 'ready'; retry: () => void;
  failed: ReadonlySet<keyof PersonalKnowledge> } & PersonalKnowledge)

/** `refreshKey` lets live screens (the player) re-read intervals as listening progresses. */
export function usePersonalKnowledge(refreshKey: unknown = null): PersonalState {
  const revision = useKnowledgeRevision((s) => s.revision)
  const progressRevision = usePlayer((state) => state.progressRevision)
  const consent = usePreferences((state) => state.listeningHistory)
  const [snapshot, setSnapshot] = useState<{ consent: boolean; state: PersonalState }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let alive = true
    void Promise.allSettled([
      knowledgeRepository.listSaved(),
      knowledgeRepository.listDiscoveries(),
      knowledgeRepository.listDismissed(),
      audioEngine.listLearningSessions().then((sessions) => sessions.flatMap((session) => session.intervals)),
    ]).then(([saved, discoveries, dismissed, intervals]) => {
      if (!alive) return
      const failed = new Set<keyof PersonalKnowledge>()
      if (saved.status === 'rejected') failed.add('saved')
      if (discoveries.status === 'rejected') failed.add('discoveries')
      if (dismissed.status === 'rejected') failed.add('dismissed')
      if (intervals.status === 'rejected') failed.add('intervals')
      setSnapshot({ consent, state: { status: 'ready', failed, retry: () => setAttempt((n) => n + 1),
        saved: saved.status === 'fulfilled' ? saved.value : [], discoveries: discoveries.status === 'fulfilled' ? discoveries.value : [],
        dismissed: new Set(dismissed.status === 'fulfilled' ? dismissed.value.map((d) => d.id) : []),
        intervals: intervals.status === 'fulfilled' ? intervals.value : [] } })
    })
    return () => {
      alive = false
    }
  }, [revision, refreshKey, consent, progressRevision, attempt])
  return snapshot?.consent === consent ? snapshot.state : { status: 'loading' }
}
