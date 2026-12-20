import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { GitFork } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { audioEngine } from '@/features/player/audioEngine'
import { coveredMs, formatClock } from '@/features/player/listeningMath'
import { usePlayer } from '@/features/player/playerStore'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { deferredRepository, dismissLegacyDeferral, importLegacyDeferrals, type LaterDive } from '@/services/repositories/branchingRepository'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { DeferredFork } from '@/types/branching'
import { getBranchGraph } from './branchingEngine'

export function DeferredExploration({ contentId, originSessionId, showRecovery = false }: { contentId?: string; originSessionId?: string; showRecovery?: boolean }) {
  const t = useT()
  const pick = useLocalized()
  const navigate = useNavigate()
  const id = useId()
  const revision = usePlayer((state) => state.deferredRevision)
  const [records, setRecords] = useState<DeferredFork[]>()
  const [later, setLater] = useState<LaterDive[]>()
  const location = useLocation()
  const focus = (location.state as { focus?: string } | null)?.focus === 'deferred'
  const section = useRef<HTMLElement>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [feedback, setFeedback] = useState<'dismissed' | 'restored' | 'unavailable' | 'error'>()
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let current = true
    void importLegacyDeferrals().then(async (unavailable) => {
      const rows = await deferredRepository.list()
      if (!current) return
      setFailed(false)
      setRecords(rows.filter((record) => (showRecovery || !record.dismissed) && (!contentId || record.contentId === contentId) &&
        (!originSessionId || record.originSessionId === originSessionId)))
      setLater(originSessionId ? [] : unavailable.filter((row) => !contentId || row.contentId === contentId).toSorted((a, b) => b.savedAt.localeCompare(a.savedAt)))
    }).catch(() => { if (current) setFailed(true) })
    return () => { current = false }
  }, [contentId, originSessionId, revision, showRecovery, attempt])

  // Arriving from a fork's "Deferred path" button: bring this section into view once its items are loaded.
  useEffect(() => {
    if (!contentId && focus && later) section.current?.scrollIntoView({ block: 'start' })
  }, [contentId, focus, later])

  async function act(action: () => Promise<unknown>) {
    setFeedback(undefined)
    setBusy(true)
    try { await action() } catch { setFeedback('error') } finally { setBusy(false) }
  }

  const dismissed = records?.filter((record) => record.dismissed && record.options?.length) ?? []
  const active = records?.filter((record) => !record.dismissed)

  return (
    <section ref={section} id={contentId ? undefined : 'deferred'} aria-labelledby={id} className="min-w-0 scroll-mt-20 border-t border-line pt-4">
      <h2 id={id} className="flex items-center gap-2 text-h3 text-ink"><GitFork className="size-5 shrink-0 text-accent-ink" aria-hidden="true" />{t('home.deferred')}</h2>
      {failed ? <div className="mt-2 flex flex-wrap items-center gap-2 text-small text-error-ink">
        <span role="status">{t('k.personalError')}</span><Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>{t('state.retry')}</Button>
      </div> : null}
      {feedback ? <p role="status" className="mt-2 text-small text-ink">{t(feedback === 'error' ? 'k.mine.writeError' :
        feedback === 'unavailable' ? 'branch.unavailable' : `branch.deferred.feedback.${feedback}`)}</p> : null}
      {!active?.length && !later?.length && !failed ? <p role="status" className="mt-2 text-small text-ink-muted">{t(records && later ? 'branch.deferred.empty' : 'state.loading')}</p> : null}
      {later?.map((item) => {
        const content = catalogRepository.getContent(item.contentId)
        const dive = content?.deepDives?.find((candidate) => candidate.id === item.id)
        return (
          <article key={item.id} data-testid="later-dive" className="mt-3 rounded-md border border-line bg-surface p-4">
            {content ? <Link to={paths.app.content(content.id)} className="text-small text-accent-ink underline">{pick(content.title)}</Link> : null}
            {dive ? <h3 className="mt-1 text-h4 text-ink">{pick(dive.topic)}</h3> : null}
            <p className="mt-2 text-small text-ink-muted">{t('branch.unavailable')}</p>
            <Button variant="ghost" className="max-w-full px-0 whitespace-normal!" disabled={busy}
              onClick={() => void act(async () => {
                await dismissLegacyDeferral(item.id)
                setLater((rows) => rows?.filter((row) => row.id !== item.id))
              })}>{t('home.dismissDeferred')}</Button>
          </article>
        )
      })}
      {active?.map((record) => {
        const found = catalogRepository.getContent(record.contentId)
        const content = found?.versionId === record.versionId ? found : undefined
        const graph = getBranchGraph(content)
        const fork = graph?.versionId === record.versionId ? graph.forks.find((item) => item.id === record.forkId) : undefined
        return (
          <article key={record.id} className="mt-3 rounded-md border border-line bg-surface p-4">
            {content ? <Link to={paths.app.content(content.id)} className="text-small text-accent-ink underline">{pick(content.title)}</Link> : null}
            {fork ? (
              <>
                <h3 className="mt-1 text-h4 text-ink">{pick(fork.context)}</h3>
                <ul className="mt-2 divide-y divide-line">
                  {record.options.map((item) => {
                    const option = fork.options.find((candidate) => candidate.id === item.optionId && candidate.deferEligible !== false)
                    if (!option) return null
                    const duration = option.path.clips.reduce((sum, clip) => sum + clip.endMs - clip.startMs, 0)
                    const heard = Object.values(item.heard).reduce((sum, ranges) => sum + coveredMs(ranges), 0)
                    const label = pick(option.title)
                    return (
                      <li key={item.optionId} className="py-2">
                        <Button variant="ghost" className="min-h-11 max-w-full px-0 whitespace-normal! text-start text-accent-ink [overflow-wrap:anywhere]" disabled={busy}
                          onClick={() => void act(async () => {
                            if (await audioEngine.startDeferred(record.id, item.optionId)) navigate(paths.app.player)
                            else setFeedback('unavailable')
                          })}>{label}</Button>
                        <div className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
                          <span className="rounded bg-elevated px-2 py-1 font-medium text-ink">{t(`branch.deferred.${item.status}`)}</span>
                          <bdi>{heard > 0 ? `${formatClock(heard)} / ${formatClock(duration)}` : formatClock(duration)}</bdi>
                        </div>
                        {heard > 0 ? <progress value={heard} max={duration} aria-label={`${t('home.progress')}: ${label}`} className="mt-1 h-1.5 w-full accent-accent" /> : null}
                      </li>
                    )
                  })}
                </ul>
              </>
            ) : <p className="mt-2 text-small text-ink-muted">{t('branch.unavailable')}</p>}
            <Button variant="ghost" className="max-w-full px-0 whitespace-normal!" disabled={busy}
              onClick={() => void act(async () => { await audioEngine.dismissDeferred(record.id); setFeedback('dismissed') })}>{t('home.dismissDeferred')}</Button>
          </article>
        )
      })}
      {dismissed.length ? <details className="mt-4 rounded-md border border-line bg-surface p-3">
        <summary className="min-h-11 cursor-pointer py-2 font-medium text-ink">{t('branch.deferred.dismissed')} ({dismissed.length})</summary>
        <ul className="divide-y divide-line">{dismissed.map((record) => {
          const found = catalogRepository.getContent(record.contentId)
          const content = found?.versionId === record.versionId ? found : undefined
          const fork = getBranchGraph(content)?.forks.find((item) => item.id === record.forkId &&
            record.options.some((option) => item.options.some((current) => current.id === option.optionId && current.deferEligible !== false)))
          return <li key={record.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="min-w-0 break-words"><p>{content ? pick(content.title) : record.contentId}</p>
              <p className="text-small text-ink-muted">{fork ? pick(fork.context) : t('branch.unavailable')}</p></div>
            <Button variant="secondary" disabled={busy || !fork} onClick={() => void act(async () => {
              setFeedback(await audioEngine.restoreDeferred(record.id) ? 'restored' : 'unavailable')
            })}>{t('branch.deferred.restore')}</Button>
          </li>
        })}</ul>
      </details> : null}
    </section>
  )
}
