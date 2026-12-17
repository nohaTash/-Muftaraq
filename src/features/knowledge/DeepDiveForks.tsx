import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { GitFork, Layers, X } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { Button } from '@/components/ui/Button'
import { formatClock } from '@/features/player/listeningMath'
import { usePlayer } from '@/features/player/playerStore'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { laterDiveRepository, transitionRepository } from '@/services/repositories/branchingRepository'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { Content, DeepDive } from '@/types/media'
import { cn } from '@/utils/cn'
import { useListenAt } from './components'

/** Height reserved above the progress bar for one row of fork chips (px). */
const LANE = 56
/** One more chip row (chip `min-h-11` + 4px gap) when several branches leave the same point. */
const ROW = 48
/** Centre of a chip row, from the top of the lane. */
const chipY = (row: number) => 22 + row * ROW

/** Dives whose parts overlap `dive` (itself included): they fork from the same place. */
const overlapping = (dives: DeepDive[], dive: DeepDive) => dives.filter((o) => o.startMs < dive.endMs && dive.startMs < o.endMs)

/**
 * "Interactive path": authored "go deeper" links drawn ON the progress bar.
 * While playback is inside a part that has deeper episodes, a node lights up on the bar and one
 * curved branch per deeper episode rises from it to a chip naming that episode, so the same point
 * can fork two (or more) ways. Nothing pauses; the viewer decides.
 * In the normal path (mode 'free') this renders the bar alone.
 */
export function DeepDiveForks({ content, children }: { content: Content; children: ReactNode }) {
  const mode = usePlayer((s) => (s.contentId === content.id ? s.branch.mode : 'free'))
  const second = usePlayer((s) => (s.contentId === content.id ? Math.floor(s.originalMs / 1000) : -1))
  const dives = (content.deepDives ?? []).filter((d) => catalogRepository.getContent(d.targetContentId)?.audio)
  const durationMs = content.audio?.durationMs ?? 0
  if (mode !== 'interactive' || !dives.length || durationMs <= 0) return <>{children}</>
  // Room for the busiest fork point, reserved up front so the page does not jump when a fork appears.
  const rows = Math.max(...dives.map((d) => overlapping(dives, d).length))
  const lane = LANE + (rows - 1) * ROW
  const active = dives.filter((d) => second * 1000 >= d.startMs && second * 1000 < d.endMs)
  return (
    <div className="relative" data-testid="deep-forks">
      <div style={{ height: lane }} aria-hidden="true" />
      {children}
      {active.length ? <ForkPoint key={active.map((d) => d.id).join('|')} content={content} dives={active} durationMs={durationMs} lane={lane} /> : null}
    </div>
  )
}

function ForkPoint({ content, dives, durationMs, lane }: { content: Content; dives: DeepDive[]; durationMs: number; lane: number }) {
  const t = useT()
  const reduce = useReducedMotion()
  const gradient = useId()
  const trackY = lane + 22 // centre of the progress track inside the Timeline row (`h-11`)
  const startMs = Math.min(...dives.map((d) => d.startMs))
  const start = (startMs / durationMs) * 100
  // Past the middle the chips grow back toward the start, so they never leave the bar's width.
  const flip = start > 55

  return (
    <>
      {/* the stretch of the bar each deeper episode expands on */}
      {dives.map((dive) => (
        <span key={dive.id} aria-hidden="true" className="pointer-events-none absolute h-1.5 -translate-y-1/2 rounded-full bg-brand-violet/60"
          style={{ top: trackY, insetInlineStart: `${(dive.startMs / durationMs) * 100}%`, width: `${Math.max(0.6, ((dive.endMs - dive.startMs) / durationMs) * 100)}%` }} />
      ))}
      {/* the branches: one curve per deeper episode, all leaving the same node */}
      <svg aria-hidden="true" width="34" height={trackY} viewBox={`0 0 34 ${trackY}`}
        className={cn('pointer-events-none absolute top-0 z-[11] overflow-visible', flip ? '-scale-x-100 rtl:scale-x-100' : 'rtl:-scale-x-100')}
        style={flip ? { insetInlineEnd: `calc(${100 - start}% - 1px)` } : { insetInlineStart: `calc(${start}% - 1px)` }}>
        <defs>
          <linearGradient id={gradient} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="var(--mf-brand-violet)" />
            <stop offset="1" stopColor="var(--mf-brand-rose)" />
          </linearGradient>
        </defs>
        {dives.map((dive, row) => {
          const end = chipY(row)
          return (
            <g key={dive.id}>
              <path d={`M1 ${trackY} C 1 ${end + (trackY - end) * 0.4}, 20 ${end + (trackY - end) * 0.5}, 20 ${end}`} fill="none"
                stroke={`url(#${gradient})`} strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="20" cy={end} r="4.5" fill="var(--mf-canvas)" stroke="var(--mf-brand-rose)" strokeWidth="2" />
            </g>
          )
        })}
      </svg>
      {/* the fork node sitting on the bar */}
      <span aria-hidden="true" className={cn('pointer-events-none absolute size-3.5 -translate-y-1/2 rounded-full border-[2.5px] border-brand-violet bg-canvas',
        !reduce && 'animate-[mf-fork-pulse_1.6s_ease-out_infinite]')}
        style={{ top: trackY, insetInlineStart: `calc(${start}% - 7px)` }} />

      {/* "your path forks here": beside the node, on the side away from the chips */}
      <motion.p initial={reduce ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
        role="status" className="pointer-events-none absolute whitespace-nowrap text-caption font-medium text-accent-ink"
        style={{ top: trackY - 28, ...(flip ? { insetInlineStart: `calc(${start}% + 12px)` } : { insetInlineEnd: `calc(${100 - start}% + 12px)` }) }}>
        {t(dives.length > 1 ? 'path.forkHereMany' : 'path.forkHere')}
      </motion.p>
      {dives.map((dive, row) => <ForkChip key={dive.id} content={content} dive={dive} row={row} start={start} flip={flip} />)}
    </>
  )
}

function ForkChip({ content, dive, row, start, flip }: { content: Content; dive: DeepDive; row: number; start: number; flip: boolean }) {
  const t = useT()
  const pick = useLocalized()
  const listenAt = useListenAt()
  const navigate = useNavigate()
  const [laterFailed, setLaterFailed] = useState(false)
  const reduce = useReducedMotion()
  const popoverId = useId()
  const box = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const target = catalogRepository.getContent(dive.targetContentId)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node) && !card.current?.contains(e.target as Node)) setOpen(false) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown) }
  }, [open])

  if (!target) return null
  const anchor = flip ? { insetInlineEnd: `${100 - start}%` } : { insetInlineStart: `${start}%` }

  return (
    <>
      <motion.div ref={box} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: reduce ? 0 : row * 0.08, ease: [0.23, 1, 0.32, 1] }}
        className="absolute z-10 max-w-[min(20rem,calc(100%-1rem))]" style={{ ...anchor, top: row * ROW }}>
        <div className={cn('relative', flip ? 'me-5' : 'ms-5')}>
          {/* With several branches the topic tells them apart; with one it reads "Go deeper". */}
          <button type="button" aria-expanded={open} aria-controls={popoverId} onClick={() => setOpen((v) => !v)}
            data-testid="deep-fork"
            className={cn('flex min-h-11 max-w-full items-center gap-2 rounded-md border bg-surface py-1 ps-1 pe-3 text-start shadow-md',
              'border-brand-violet/60 ring-2 ring-brand-violet/20',
              'transition-[border-color,box-shadow,transform] duration-200 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-focus')}>
            <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-elevated text-brand-rose"><Layers className="size-4.5" aria-hidden="true" /></span>
            <span className="min-w-0">
              <span className="block truncate text-caption text-ink-muted">{pick(dive.topic)} · <bdi dir="ltr" className="tabular-nums">{formatClock(dive.startMs)}</bdi></span>
              <span className="block truncate text-small font-medium text-ink">{pick(target.title)}</span>
            </span>
          </button>
        </div>
      </motion.div>
      {open ? (
        <motion.div ref={card} id={popoverId} role="dialog" aria-label={pick(target.title)}
          initial={reduce ? false : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          className="absolute bottom-full z-20 mb-1 w-[min(20rem,100%)] origin-bottom rounded-lg border border-line bg-surface p-3 shadow-lg"
          style={{ insetInlineStart: `clamp(0px, calc(${start}% - 10rem), calc(100% - min(20rem, 100%)))` }}>
          <div className="flex items-start gap-2">
            <p className="min-w-0 flex-1 text-caption font-medium text-ai-ink">{t('k.deep.title')}: <span className="text-ink">{pick(dive.topic)}</span></p>
            <button type="button" onClick={() => setOpen(false)} aria-label={t('k.deep.later')}
              className="-me-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-sm text-ink-muted hover:bg-elevated hover:text-ink">
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-body font-medium text-ink">{pick(target.title)}</p>
          <p className="mt-1 text-small text-ink-muted">{pick(dive.reason)}</p>
          <p className="mt-2 text-caption text-ink-muted">{t('k.deep.from')} <bdi dir="ltr" className="tabular-nums">{formatClock(dive.targetStartMs)}</bdi></p>
          <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
            {/* Keep it for later: saved to the deferred path, then the listener is taken there. Playback is not touched. */}
            <Button size="sm" variant="secondary" data-testid="deep-later" onClick={() => {
              setLaterFailed(false)
              void laterDiveRepository.save({ id: dive.id, contentId: content.id, atMs: dive.startMs, savedAt: new Date().toISOString() })
                .then(() => {
                  usePlayer.setState((s) => ({ deferredRevision: s.deferredRevision + 1 }))
                  setOpen(false)
                  navigate(paths.app.home, { state: { focus: 'deferred' } })
                }, () => setLaterFailed(true))
            }}><GitFork aria-hidden="true" />{t('path.later')}</Button>
            <Button size="sm" onClick={() => {
              setOpen(false)
              // Remember the move for the personal path (local only); playback goes on even if saving fails.
              void transitionRepository.add({ fromContentId: content.id, fromMs: usePlayer.getState().originalMs, toContentId: target.id, toMs: dive.targetStartMs, diveId: dive.id, at: new Date().toISOString() }).catch(() => {})
              void listenAt(target.id, dive.targetStartMs)
            }}>{t('k.deep.watch')}</Button>
          </div>
          {laterFailed ? <p role="alert" className="mt-2 text-caption text-error-ink">{t('branch.unavailable')}</p> : null}
        </motion.div>
      ) : null}
    </>
  )
}
