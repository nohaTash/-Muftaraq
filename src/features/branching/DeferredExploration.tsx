import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { GitFork, Layers } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { audioEngine } from '@/features/player/audioEngine'
import { coveredMs, formatClock } from '@/features/player/listeningMath'
import { usePlayer } from '@/features/player/playerStore'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { deferredRepository, laterDiveRepository, transitionRepository, type LaterDive } from '@/services/repositories/branchingRepository'
import { useListenAt } from '@/features/knowledge/components'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { DeferredFork } from '@/types/branching'
import { getBranchGraph } from './branchingEngine'

export function DeferredExploration({ contentId }: { contentId?: string }) {
  const t = useT()
  const pick = useLocalized()
  const navigate = useNavigate()
  const id = useId()
  const revision = usePlayer((state) => state.deferredRevision)
  const [records, setRecords] = useState<DeferredFork[]>()
  // Deep dives kept for later from the interactive path's forks (same section, own store).
  const [later, setLater] = useState<LaterDive[]>()
  const listenAt = useListenAt()
  const location = useLocation()
  const focus = (location.state as { focus?: string } | null)?.focus === 'deferred'
  const section = useRef<HTMLElement>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let current = true
    void deferredRepository.list().then((rows) => {
      if (current) setRecords(rows.filter((record) => !record.dismissed && (!contentId || record.contentId === contentId)))
    }, () => { if (current) setFailed(true) })
    void laterDiveRepository.list().then((rows) => {
      if (current) setLater(rows.filter((row) => !contentId || row.contentId === contentId).toSorted((a, b) => b.savedAt.localeCompare(a.savedAt)))
    }, () => { if (current) setFailed(true) })
    return () => { current = false }
  }, [contentId, revision])

  // Arriving from a fork's "Deferred path" button: bring this section into view once its items are loaded.
  useEffect(() => {
    if (!contentId && focus && later) section.current?.scrollIntoView({ block: 'start' })
  }, [contentId, focus, later])

  async function act(action: () => Promise<unknown>) {
    setFailed(false)
    setBusy(true)
    try { await action() } catch { setFailed(true) } finally { setBusy(false) }
  }

  return (
    <section ref={section} id={contentId ? undefined : 'deferred'} aria-labelledby={id} className="min-w-0 scroll-mt-20 border-t border-line pt-4">
      <GitFork className="mb-2 size-5 text-accent-ink" aria-hidden="true" />
      <h2 id={id} className="text-h3 text-ink">{t('home.deferred')}</h2>
      {failed ? <p role="status" className="mt-2 text-small text-error-ink">{t('branch.unavailable')}</p> : null}
      {!records?.length && !later?.length && !failed ? <p className="mt-2 text-small text-ink-muted">{t(records && later ? 'branch.deferred.empty' : 'state.loading')}</p> : null}
      {later?.map((item) => {
        const content = catalogRepository.getContent(item.contentId)
        const dive = content?.deepDives?.find((candidate) => candidate.id === item.id)
        const target = dive && catalogRepository.getContent(dive.targetContentId)
        return (
          <article key={item.id} data-testid="later-dive" className="mt-3 rounded-md border border-line bg-surface p-4">
            {content ? <Link to={paths.app.content(content.id)} className="text-small text-accent-ink underline">{pick(content.title)}</Link> : null}
            {dive && target ? (
              <>
                <h3 className="mt-1 text-h4 text-ink">{pick(dive.topic)}</h3>
                <p className="mt-1 text-caption text-ink-muted">{t('path.later')} · <bdi dir="ltr" className="tabular-nums">{formatClock(item.atMs)}</bdi></p>
                <Button variant="ghost" className="mt-1 max-w-full px-0 whitespace-normal! text-start text-accent-ink" disabled={busy}
                  onClick={() => void act(async () => {
                    await transitionRepository.add({ fromContentId: item.contentId, fromMs: item.atMs, toContentId: target.id, toMs: dive.targetStartMs, diveId: dive.id, at: new Date().toISOString() }).catch(() => {})
                    await listenAt(target.id, dive.targetStartMs)
                  })}>
                  <Layers aria-hidden="true" />{t('k.deep.watch')}: {pick(target.title)}
                </Button>
              </>
            ) : <p className="mt-2 text-small text-ink-muted">{t('branch.unavailable')}</p>}
            <Button variant="ghost" className="max-w-full px-0 whitespace-normal!" disabled={busy}
              onClick={() => void act(async () => {
                await laterDiveRepository.remove(item.id)
                setLater((rows) => rows?.filter((row) => row.id !== item.id))
              })}>{t('home.dismissDeferred')}</Button>
          </article>
        )
      })}
      {records?.map((record) => {
        const content = catalogRepository.getContent(record.contentId)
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
                        <Button variant="ghost" className="max-w-full px-0 whitespace-normal! text-start text-accent-ink" disabled={busy}
                          onClick={() => void act(async () => {
                            if (await audioEngine.startDeferred(record.id, item.optionId)) navigate(paths.app.player)
                            else setFailed(true)
                          })}>{label}</Button>
                        <p className="text-caption text-ink-muted"><bdi>{formatClock(duration)}</bdi> · {t(`branch.deferred.${item.status}`)}</p>
                        {heard > 0 ? <progress value={heard} max={duration} aria-label={`${t('home.progress')}: ${label}`} className="mt-1 h-1.5 w-full accent-accent" /> : null}
                      </li>
                    )
                  })}
                </ul>
              </>
            ) : <p className="mt-2 text-small text-ink-muted">{t('branch.unavailable')}</p>}
            <Button variant="ghost" className="max-w-full px-0 whitespace-normal!" disabled={busy}
              onClick={() => void act(() => audioEngine.dismissDeferred(record.id))}>{t('home.dismissDeferred')}</Button>
          </article>
        )
      })}
    </section>
  )
}
