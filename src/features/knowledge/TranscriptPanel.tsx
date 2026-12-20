import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ScrollText, Search } from 'lucide-react'
import { audioEngine } from '@/features/player/audioEngine'
import { formatClock } from '@/features/player/listeningMath'
import { usePlayer } from '@/features/player/playerStore'
import { CollapsiblePanel } from '@/components/ui/CollapsiblePanel'
import { useT } from '@/hooks/useT'
import type { KnowledgeIndex } from '@/types/knowledge'
import type { Content } from '@/types/media'
import { cn } from '@/utils/cn'
import { normalizeArabic } from './arabic'
import { WithKnowledgeIndex } from './components'
import { contentLines, lineAt } from './engine'
import { resolveKnowledgeSource, transcriptReviewLabel } from './source'

/**
 * Interactive transcript under the video / cover: every spoken sentence with its time,
 * the current one highlighted and followed, click to jump, search inside the episode.
 * Text is the automatic transcript, verbatim, and labelled as unreviewed.
 */
export function TranscriptPanel({ content, branchMedia = false }: { content: Content; branchMedia?: boolean }) {
  return <WithKnowledgeIndex>{(index) => <Transcript index={index} content={content} branchMedia={branchMedia} />}</WithKnowledgeIndex>
}

function Transcript({ index, content, branchMedia }: { index: KnowledgeIndex; content: Content; branchMedia: boolean }) {
  const t = useT()
  const searchId = useId()
  const listRef = useRef<HTMLOListElement>(null)
  const [query, setQuery] = useState('')
  const [follow, setFollow] = useState(true)
  const [jumpError, setJumpError] = useState<'pending' | 'unavailable'>()
  const originalMs = usePlayer((s) => branchMedia ? s.positionMs : s.originalMs)
  const loaded = usePlayer((s) => branchMedia ? Boolean(s.branch.active) : s.contentId === content.id)

  const mediaId = content.audio?.id
  const cues = useMemo(() => contentLines(index, content.id, content.versionId, mediaId), [index, content.id, content.versionId, mediaId])
  const episode = index.episodes.find((e) => e.contentId === content.id && e.versionId === content.versionId)
  const partialMs = episode?.transcribedThroughMs
  const q = normalizeArabic(query)
  const visible = q ? cues.filter((c) => normalizeArabic(c.text).includes(q)) : cues
  const currentId = loaded ? lineAt(cues, originalMs)?.id : undefined

  // Keep the current sentence in view inside the panel (never scrolls the page itself).
  useEffect(() => {
    if (!follow || q || !currentId) return
    const list = listRef.current
    const item = list?.querySelector<HTMLElement>(`[data-cue="${currentId}"]`)
    if (list && item) list.scrollTo({ top: item.offsetTop - list.clientHeight / 3, behavior: 'smooth' })
  }, [currentId, follow, q])

  const jump = (ms: number) => {
    const source = resolveKnowledgeSource({ contentId: content.id, versionId: content.versionId, mediaId, atMs: ms })
    setJumpError(source ? audioEngine.seekKnowledgeSource(source, ms) : 'unavailable')
  }

  if (!cues.length) {
    return (
      <CollapsiblePanel storageKey="transcript" icon={<ScrollText aria-hidden="true" />} title={t('k.tr.title')}>
        <p className="p-3 text-small text-ink-muted sm:px-4">{t('k.tr.pending')}</p>
      </CollapsiblePanel>
    )
  }

  return (
    <CollapsiblePanel storageKey="transcript" icon={<ScrollText aria-hidden="true" />} title={t('k.tr.title')}
      aside={<span className="text-caption text-ink-muted">{t(transcriptReviewLabel(episode?.transcriptStatus))}</span>}>
      <div id="transcript-title" className="flex flex-wrap items-center gap-3 border-b border-line p-3 sm:p-4">
        {partialMs ? (
          <span role="status" className="w-full text-small text-warning-ink">
            {t('k.tr.partial')} <bdi dir="ltr" className="tabular-nums">{formatClock(partialMs)}</bdi>{t('k.tr.partialMore')}
          </span>
        ) : null}
        <label className="ms-auto inline-flex min-h-11 items-center gap-2 text-small text-ink-muted">
          <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} className="size-4 accent-[var(--mf-accent)]" />
          {t('k.tr.follow')}
        </label>
        <div className="relative w-full">
          <label htmlFor={searchId} className="sr-only">{t('k.tr.search')}</label>
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input id={searchId} type="search" dir="auto" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('k.tr.search')}
            className="min-h-11 w-full rounded-md border border-line-strong bg-canvas ps-9 pe-3 text-body text-ink" />
        </div>
      </div>
      {jumpError ? <p role="status" className="px-3 py-2 text-small text-error-ink">{t(`k.source.${jumpError}`)}</p> : null}
      {visible.length ? (
        <ol ref={listRef} className="relative max-h-[22rem] overflow-y-auto overscroll-contain p-2 sm:p-3" aria-label={t('k.tr.title')}>
          {visible.map((cue) => {
            const current = cue.id === currentId
            return (
              <li key={cue.id} data-cue={cue.id}>
                <button
                  type="button"
                  onClick={() => jump(cue.startMs)}
                  aria-current={current ? 'true' : undefined}
                  className={cn(
                    'flex w-full gap-3 rounded-sm px-2.5 py-2 text-start transition-colors duration-150',
                    current ? 'bg-accent-soft' : 'hover:bg-elevated',
                  )}
                >
                  <bdi dir="ltr" className={cn('shrink-0 pt-0.5 text-caption tabular-nums', current ? 'text-accent-ink' : 'text-ink-muted')}>
                    {formatClock(cue.startMs)}
                  </bdi>
                  <span dir="rtl" lang="ar" className={cn('text-body [overflow-wrap:anywhere]', current ? 'font-medium text-ink' : 'text-ink', cue.flagged && 'text-ink-muted')}>
                    {cue.text}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="p-4 text-small text-ink-muted">{t('k.tr.noResults')}</p>
      )}
    </CollapsiblePanel>
  )
}
