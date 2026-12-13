import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { audioEngine } from '@/features/player/audioEngine'
import { FREE_DAILY_ALLOWANCE_MS } from '@/features/player/listeningMath'
import { usePlayer } from '@/features/player/playerStore'
import { paths } from '@/routes/paths'
import { listeningRepository } from '@/services/repositories/listeningRepository'
import type { ListeningInterval, PlaybackProgress } from '@/types/listening'
import { canPlayContent, type Content } from '@/types/media'

interface History {
  progress?: PlaybackProgress
  intervals: ListeningInterval[]
}

export function useDetailsPlayback(content: Content) {
  const navigate = useNavigate()
  const [history, setHistory] = useState<History>()
  const [historyFailed, setHistoryFailed] = useState(false)
  const [playFailed, setPlayFailed] = useState(false)
  const [pending, setPending] = useState(false)
  const starting = useRef(false)
  const mounted = useRef(false)
  const revision = usePlayer((s) => s.progressRevision)
  const sessionId = usePlayer((s) => s.contentId === content.id ? s.sessionId : null)
  const playing = usePlayer((s) => s.contentId === content.id && (s.transport === 'playing' || s.transport === 'buffering' || (s.transport === 'seeking' && s.pauseReason === null)))
  const quotaReached = usePlayer((s) => s.usedTodayMs !== null && s.usedTodayMs >= FREE_DAILY_ALLOWANCE_MS)
  const playable = canPlayContent(content)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    if (!playable) return
    let cancelled = false
    async function read() {
      const progress = await listeningRepository.getProgressForVersion(content.id, content.versionId)
      const id = sessionId ?? progress?.sessionId
      const intervals = id ? await listeningRepository.getIntervals(id) : []
      if (cancelled) return
      setHistory({ progress, intervals })
      setHistoryFailed(false)
    }
    void read().catch(() => !cancelled && setHistoryFailed(true))
    return () => { cancelled = true }
  }, [content.id, content.versionId, playable, revision, sessionId])

  const start = async (options?: Parameters<typeof audioEngine.start>[1]) => {
    if (!playable || quotaReached || starting.current) return
    starting.current = true
    setPending(true)
    setPlayFailed(false)
    try {
      await audioEngine.start(content, options)
      if (mounted.current) navigate(paths.app.player)
    } catch {
      if (mounted.current) setPlayFailed(true)
    } finally {
      starting.current = false
      if (mounted.current) setPending(false)
    }
  }

  return { history, historyFailed, playFailed, pending, playing, quotaReached, start }
}
