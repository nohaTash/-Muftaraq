import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { knowledgeRepository } from '@/services/repositories/knowledgeRepository'
import type { Discovery, KnowledgeIndex, SavedItem } from '@/types/knowledge'
import type { ListeningInterval } from '@/types/listening'
import { audioEngine } from '@/features/player/audioEngine'
import { usePlayer } from '@/features/player/playerStore'
import { usePreferences } from '@/stores/preferencesStore'

// ------------------------------------------------------------------ the offline index
let indexPromise: Promise<KnowledgeIndex> | null = null

/** Fetches public/knowledge/index.json once per page load. */
export function loadKnowledgeIndex() {
  // A git-ignored index.local.json (includes local-only media) wins on this machine; otherwise the public index.
  const fetchIndex = (url: string) =>
    fetch(url).then((response) => {
      if (!response.ok || !response.headers.get('content-type')?.includes('json')) throw new Error(`index ${response.status}`)
      return response.json() as Promise<KnowledgeIndex>
    })
  indexPromise ??= (import.meta.env.DEV && import.meta.env.MODE === 'local-media-review'
    ? fetchIndex('/knowledge/index.local.json').catch(() => fetchIndex('/knowledge/index.json'))
    : fetchIndex('/knowledge/index.json'))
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
/** Bumped after every write so every screen re-reads the same truth. */
export const useKnowledgeRevision = create<{ revision: number; bump: () => void }>()((set) => ({
  revision: 0,
  bump: () => set((s) => ({ revision: s.revision + 1 })),
}))

export interface PersonalKnowledge {
  saved: SavedItem[]
  discoveries: Discovery[]
  dismissed: Set<string>
  intervals: ListeningInterval[]
}

export type PersonalState = { status: 'loading' } | { status: 'error' } | ({ status: 'ready' } & PersonalKnowledge)

/** `refreshKey` lets live screens (the player) re-read intervals as listening progresses. */
export function usePersonalKnowledge(refreshKey: unknown = null): PersonalState {
  const revision = useKnowledgeRevision((s) => s.revision)
  const progressRevision = usePlayer((state) => state.progressRevision)
  const consent = usePreferences((state) => state.listeningHistory)
  const [state, setState] = useState<PersonalState>({ status: 'loading' })
  useEffect(() => {
    let alive = true
    Promise.all([
      knowledgeRepository.listSaved(),
      knowledgeRepository.listDiscoveries(),
      knowledgeRepository.listDismissed(),
      audioEngine.listLearningSessions().then((sessions) => sessions.flatMap((session) => session.intervals)),
    ])
      .then(([saved, discoveries, dismissed, intervals]) =>
        alive && setState({ status: 'ready', saved, discoveries, dismissed: new Set(dismissed.map((d) => d.id)), intervals }),
      )
      .catch(() => alive && setState({ status: 'error' }))
    return () => {
      alive = false
    }
  }, [revision, refreshKey, consent, progressRevision])
  return state
}
