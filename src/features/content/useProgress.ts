import { useEffect, useState } from 'react'
import { usePlayer } from '@/features/player/playerStore'
import { listeningRepository } from '@/services/repositories/listeningRepository'
import type { PlaybackProgress } from '@/types/listening'

/**
 * Reads saved resume progress from IndexedDB.
 * `undefined` while loading, then a list (possibly empty).
 * Re-reads when playback pauses/ends so screens stay current.
 */
export function useAllProgress() {
  const transport = usePlayer((s) => s.transport)
  const [progress, setProgress] = useState<PlaybackProgress[] | undefined>(undefined)
  useEffect(() => {
    let cancelled = false
    listeningRepository
      .listProgress()
      .then((list) => !cancelled && setProgress(list))
      .catch(() => !cancelled && setProgress([]))
    return () => {
      cancelled = true
    }
  }, [transport])
  return progress
}

export function useProgress(contentId: string) {
  const all = useAllProgress()
  return all === undefined ? undefined : (all.find((p) => p.contentId === contentId) ?? null)
}
