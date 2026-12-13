import { useEffect, useId, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { GitFork } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { audioEngine } from '@/features/player/audioEngine'
import { coveredMs, formatClock } from '@/features/player/listeningMath'
import { usePlayer } from '@/features/player/playerStore'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { deferredRepository } from '@/services/repositories/branchingRepository'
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
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let current = true
    void deferredRepository.list().then((rows) => {
      if (current) setRecords(rows.filter((record) => !record.dismissed && (!contentId || record.contentId === contentId)))
    }, () => { if (current) setFailed(true) })
    return () => { current = false }
  }, [contentId, revision])

  async function act(action: () => Promise<unknown>) {
    setFailed(false)
    setBusy(true)
    try { await action() } catch { setFailed(true) } finally { setBusy(false) }
  }

  return (
    <section aria-labelledby={id} className="min-w-0 border-t border-line pt-4">
      <GitFork className="mb-2 size-5 text-accent-ink" aria-hidden="true" />
      <h2 id={id} className="text-h3 text-ink">{t('home.deferred')}</h2>
      {failed ? <p role="status" className="mt-2 text-small text-error-ink">{t('branch.unavailable')}</p> : null}
      {!records?.length && !failed ? <p className="mt-2 text-small text-ink-muted">{t(records ? 'branch.deferred.empty' : 'state.loading')}</p> : null}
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
