import { useLayoutEffect, useRef } from 'react'
import { ShieldAlert } from 'lucide-react'
import { useT } from '@/hooks/useT'
import type { Content } from '@/types/media'
import { audioEngine, mediaHost } from './audioEngine'
import { usePlayer } from './playerStore'

/**
 * Shows the engine's single <video> element inside the player. The element itself lives in the
 * engine: when the player page closes it moves back to an off-screen host and keeps playing
 * (sound continues with the mini player), so navigation never interrupts the episode.
 */
export function VideoSurface({ content }: { content: Content }) {
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)
  const loaded = usePlayer((s) => Boolean(s.contentId))
  const transport = usePlayer((s) => s.transport)
  const video = content.audio?.video
  const ready = loaded && transport !== 'idle'

  // Layout effect: its cleanup runs before React detaches the page, so the element is never
  // outside the document (a detached media element is paused by the browser).
  useLayoutEffect(() => {
    const frame = ref.current
    const element = audioEngine.videoElement()
    if (!frame || !element || !ready) return
    element.className = 'h-full w-full cursor-pointer bg-black object-contain'
    // The app's own transport sits under the picture (one progress bar with the sections), so the
    // video's native controls stay off — except in full screen, where ours aren't visible.
    element.controls = false
    const toggle = () => audioEngine.toggle()
    const onFullscreen = () => { element.controls = document.fullscreenElement === frame }
    element.addEventListener('click', toggle)
    document.addEventListener('fullscreenchange', onFullscreen)
    frame.appendChild(element) // a synchronous move: playback is not interrupted
    return () => {
      element.removeEventListener('click', toggle)
      document.removeEventListener('fullscreenchange', onFullscreen)
      element.controls = false
      if (audioEngine.videoElement() === element) mediaHost().appendChild(element)
    }
  }, [ready])

  if (!video) return null
  return (
    <figure className="min-w-0">
      <div
        ref={ref}
        aria-label={t('k.video.label')}
        className="w-full overflow-hidden rounded-xl bg-black"
        style={{ aspectRatio: `${video.width} / ${video.height}` }}
      />
    </figure>
  )
}

/** Rights note for local-only video, shown under the video's transport (the bar stays right under the picture). */
export function VideoRightsNote({ content }: { content: Content }) {
  const t = useT()
  if (content.audio?.rights !== 'unconfirmed') return null
  return (
    <p className="flex items-center gap-2 text-small text-warning-ink">
      <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
      {t('k.video.rights')}
    </p>
  )
}
