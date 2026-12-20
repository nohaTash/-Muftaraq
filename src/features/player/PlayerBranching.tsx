import { useEffect, useRef } from 'react'
import { GitFork, CornerDownLeft } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { activeClip } from '@/features/branching/branchingEngine'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { usePreferences } from '@/stores/preferencesStore'
import { DECISION_SECONDS, type BranchGraph, type DecisionSeconds } from '@/types/branching'
import type { Content } from '@/types/media'
import { audioEngine } from './audioEngine'
import { formatClock } from './listeningMath'
import { usePlayer } from './playerStore'

export function PlayerModeSelector({ graph }: { graph?: BranchGraph }) {
  const t = useT()
  const mode = usePlayer((state) => state.branch.mode)
  const remember = usePlayer((state) => state.branch.remember)
  const autoDefer = usePlayer((state) => state.branch.autoDefer)
  const locale = usePreferences((state) => state.locale)
  const seconds = usePreferences((state) => state.decisionSeconds)
  const setSeconds = usePreferences((state) => state.setDecisionSeconds)
  if (!graph) return (
    <div className="space-y-1">
      <p className="text-small font-semibold text-accent-ink">{t('player.mode.free')}</p>
      <p className="text-caption text-ink-muted">{t('branch.mode.unavailable')}</p>
    </div>
  )
  return (
    <div className="min-w-0 space-y-3">
      <SegmentedControl
        legend={t('branch.mode')}
        options={[{ value: 'free', label: t('player.mode.free') }, { value: 'interactive', label: t('player.mode.interactive') }]}
        value={mode} onChange={(value) => audioEngine.setMode(value)}
      />
      <details className="rounded-md border border-line bg-surface px-3">
        <summary className="min-h-11 cursor-pointer py-2 text-small text-ink">{t('branch.settings')}</summary>
        <div className="flex flex-col gap-3 pb-3">
          <label className="flex flex-wrap items-center gap-2 text-small text-ink">
            {t('branch.timer.setting')}
            <select value={seconds === null ? 'off' : String(seconds)}
              onChange={(event) => {
                const value = event.target.value
                setSeconds(value === 'off' ? null : Number(value) as DecisionSeconds)
              }} className="min-h-11 max-w-full rounded-sm border border-line-strong bg-canvas px-2 text-ink">
              {DECISION_SECONDS.map((value) => <option key={value ?? 'off'} value={value ?? 'off'}>{value === null ? t('branch.timer.off') : `${new Intl.NumberFormat(locale).format(value)} ${t('branch.timer.seconds')}`}</option>)}
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2 text-small text-ink">
            <input type="checkbox" checked={remember} onChange={(event) => audioEngine.rememberPath(event.target.checked)} className="size-4 shrink-0 accent-accent" />
            {t('branch.remember')}
          </label>
          <label className="flex min-h-11 items-center gap-2 text-small text-ink">
            <input type="checkbox" checked={autoDefer} onChange={(event) => audioEngine.allowAutomaticDefer(event.target.checked)} className="size-4 shrink-0 accent-accent" />
            {t('branch.autoDefer')}
          </label>
        </div>
      </details>
    </div>
  )
}

export function InteractiveDecision({ graph, content }: { graph?: BranchGraph; content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const pending = usePlayer((state) => state.branch.pending)
  const fork = graph?.forks.find((item) => item.id === pending?.forkId)
  const heading = useRef<HTMLHeadingElement>(null)
  const encounterId = pending?.id
  useEffect(() => { if (encounterId) heading.current?.focus() }, [encounterId])
  if (!pending || !fork) return null
  const chapter = content.segments.find((item) => item.id === fork.contextSegmentId)
  return (
    <section aria-labelledby="fork-decision" className="min-w-0 rounded-lg border border-line-strong bg-surface p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 id="fork-decision" tabIndex={-1} ref={heading} className="scroll-my-20 text-h3 text-ink">{t('branch.decision')}</h2>
        <GitFork className="size-5 shrink-0 text-accent-ink" aria-hidden="true" />
      </div>
      {chapter ? <p className="mt-2 text-small text-ink-muted">{pick(chapter.title)}</p> : null}
      <p className="mt-2 text-body text-ink-muted">{pick(fork.context)}</p>
      {pending.remainingMs !== null ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-3">
          <p role="timer" aria-live="off" className="text-small text-ink-muted">
            {t('branch.timer.remaining')} <bdi>{Math.ceil(pending.remainingMs / 1000)}</bdi> {t('branch.timer.seconds')}
          </p>
          {pending.suspended ? <Button variant="ghost" onClick={() => audioEngine.resumeDecision()}>{t('branch.timer.resume')}</Button> : null}
        </div>
      ) : <p className="mt-3 text-small text-ink-muted">{t('branch.timer.off')}</p>}
      <ol className="mt-4 space-y-2">
        {fork.options.map((option) => (
          <li key={option.id}>
            <button type="button" aria-label={pick(option.title)} aria-describedby={`fork-option-${option.id}`}
              className="pressable block min-h-11 w-full rounded-md border border-line bg-canvas p-3 text-start hover:border-focus"
              onClick={() => audioEngine.resolveDecision(pending.id, { optionId: option.id })}>
              <span className="block text-body font-semibold text-ink">{pick(option.title)}</span>
              <span id={`fork-option-${option.id}`} className="mt-1 block text-small text-ink-muted">
                {pick(option.purpose)} · {t(`details.branch.${option.path.kind}`)} · <bdi>{formatClock(option.path.clips.reduce((sum, clip) => sum + clip.endMs - clip.startMs, 0))}</bdi>
              </span>
              {option.path.clips.some((clip) => clip.source?.contentId && clip.source.contentId !== graph?.contentId) ? (
                <span className="block text-caption text-ink-muted">{[...new Set(option.path.clips.map((clip) => {
                  const destination = catalogRepository.getContent(clip.source?.contentId ?? graph?.contentId)
                  return destination ? pick(destination.title) : pick(clip.title)
                }))].join(' · ')}</span>
              ) : null}
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="secondary" className="max-w-full whitespace-normal!" onClick={() => audioEngine.resolveDecision(pending.id, 'continue')}>{t('branch.continue')}</Button>
        {fork.options.some((option) => option.deferEligible !== false)
          ? <Button variant="ghost" className="max-w-full whitespace-normal!" onClick={() => audioEngine.resolveDecision(pending.id, 'defer')}>{t('branch.defer')}</Button> : null}
      </div>
    </section>
  )
}

export function CurrentPath({ graph, content }: { graph: BranchGraph; content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const branch = usePlayer((state) => state.branch)
  const current = activeClip(graph, branch.active)
  return (
    <section id="player-path" aria-labelledby="player-path-title" className="scroll-mt-20 border-t border-line pt-4">
      <h2 id="player-path-title" className="text-h3 text-ink">{t('branch.path')}</h2>
      <ol className="mt-3 space-y-3 border-s border-line-strong ps-4 text-small text-ink-muted">
        <li><span className="font-semibold text-ink">{t('branch.original')}</span> · {pick(content.title)}</li>
        {branch.decisions.map((decision) => {
          const fork = graph.forks.find((item) => item.id === decision.forkId)
          const optionId = typeof decision.choice === 'object' ? decision.choice.optionId : undefined
          const option = fork?.options.find((item) => item.id === optionId)
          if (!fork) return null
          return <li key={decision.encounterId}><bdi>{formatClock(fork.atMs)}</bdi> · {option ? pick(option.title) : t(decision.choice === 'defer' ? 'branch.deferred.label' : 'branch.continued')} · {t(`branch.reason.${decision.reason}`)}</li>
        })}
        {branch.pending ? <li role="status">{t('branch.pending')}</li> : null}
        {current ? <li aria-current="step">{t('branch.current')}{' '}{pick(current.clip.title)} · {t(`details.branch.${current.option.path.kind}`)}</li> : null}
        {branch.pathCompleted ? <li>{t('branch.finished')}</li> : null}
      </ol>
      {current && current.option.path.kind === 'return' && !branch.active?.deferredId ? (
        <p className="mt-3 flex flex-wrap items-center gap-x-2 text-small text-ink-muted">
          <span>{t('details.branch.returnAt')} <bdi>{formatClock(current.option.path.returnAtMs)}</bdi></span>
          <Button variant="ghost" className="max-w-full whitespace-normal!" onClick={() => audioEngine.returnToOriginal()}>
            <CornerDownLeft aria-hidden="true" />{t('branch.return')}
          </Button>
        </p>
      ) : null}
    </section>
  )
}
