import { useEffect, useState } from 'react'
import { usePlayer } from '@/features/player/playerStore'
import { audioEngine } from '@/features/player/audioEngine'
import { usePreferences } from '@/stores/preferencesStore'
import type { PlaybackProgress } from '@/types/listening'

/**
 * Reads saved resume progress from IndexedDB.
 * `undefined` while loading, then a list (possibly empty).
 * Re-reads after a checkpoint has committed so the UI never shows a stale resume position.
 */
export function useProgressSnapshot() {
  const revision = usePlayer((s) => s.progressRevision)
  const consent = usePreferences((s) => s.listeningHistory)
  const writeFailed = usePlayer((s) => s.progressUnavailable)
  const [progress, setProgress] = useState<PlaybackProgress[] | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let cancelled = false
    audioEngine
      .listProgress()
      .then((list) => {
        if (cancelled) return
        setProgress(list)
        setFailed(false)
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [revision, attempt, consent])
  return { progress, failed: failed || writeFailed, retryRead: failed ? () => setAttempt((count) => count + 1) : undefined }
}
