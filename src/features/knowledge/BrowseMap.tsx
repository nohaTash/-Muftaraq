import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, GitFork, Play } from 'lucide-react'
import { ContentCover } from '@/features/content/ContentCover'
import { formatClock } from '@/features/player/listeningMath'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { canPlayContent, type Content, type DeepDive } from '@/types/media'
import { cn } from '@/utils/cn'
import { SourcePlayback } from './components'

interface Route { from: Content; to: Content; dive: DeepDive }

/** Every playable episode, grouped by its program's main field, and the forks that link episodes. */
function buildMap() {
  const episodes = catalogRepository.listContents().filter(canPlayContent)
  const byId = new Map(episodes.map((content) => [content.id, content]))
  const routes: Route[] = episodes.flatMap((from) => (from.deepDives ?? []).flatMap((dive) => {
    const to = byId.get(dive.targetContentId)
    return to && (!dive.targetVersionId || to.versionId === dive.targetVersionId) ? [{ from, to, dive }] : []
  }))
  const lanes = new Map<string, Content[]>()
  for (const content of episodes) {
    const field = catalogRepository.getProgram(content.programId)?.categoryIds[0] ?? 'other'
    lanes.set(field, [...(lanes.get(field) ?? []), content])
  }
  // Fields with the newest episodes first, and the newest episodes first inside each field.
  const newest = (list: Content[]) => Math.max(0, ...list.map((content) => Date.parse(content.platformPublishedAt ?? '') || 0))
  const ordered = [...lanes].map(([id, list]) => [id, list.toSorted((a, b) => newest([b]) - newest([a]))] as const)
  return { episodes, routes, lanes: ordered.toSorted((a, b) => newest(b[1]) - newest(a[1])) }
}

/**
 * Explore as a map to browse (not search): fields → episodes → their titled sections, plus the
 * "go deeper" forks that link one episode to another. Questions go to Muftaraq AI.
 */
export function BrowseMap() {
  const t = useT()
  const pick = useLocalized()
  const [{ episodes, routes, lanes }] = useState(buildMap)
  const [field, setField] = useState<string | null>(null)
  const [focus, setFocus] = useState<string | null>(null)

  const go = (contentId: string) => {
    setField(null)
    setFocus(contentId)
    requestAnimationFrame(() => document.getElementById(`map-${contentId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
  }
  useEffect(() => {
    if (!focus) return
    const timer = window.setTimeout(() => setFocus(null), 2400)
    return () => window.clearTimeout(timer)
  }, [focus])

  if (!episodes.length) return <p className="text-small text-ink-muted">{t('map.empty')}</p>

  return (
    <div className="flex min-w-0 flex-col gap-10" data-testid="browse-map">
      {/* forks: the roads between episodes */}
      {routes.length ? (
        <section aria-labelledby="map-routes-title" className="min-w-0">
          <h2 id="map-routes-title" className="flex items-center gap-2 text-h3 text-ink"><GitFork className="size-5 text-accent-ink" aria-hidden="true" />{t('map.routes')}</h2>
          <p className="mt-1 max-w-[60ch] text-small text-ink-muted">{t('map.routes.hint')}</p>
          <ul className="mt-4 grid gap-3">
            {routes.map(({ from, to, dive }) => (
              <li key={dive.id} data-testid="map-route" className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-lg border border-line bg-surface p-3 sm:gap-4 sm:p-4">
                <RouteEnd content={from} onGo={go} />
                <div className="flex min-w-0 flex-col items-center gap-1 px-1 text-center">
                  <span className="text-caption font-medium text-accent-ink tabular-nums"><bdi dir="ltr">{formatClock(dive.startMs)}</bdi></span>
                  <span aria-hidden="true" className="flex w-12 items-center sm:w-24">
                    <span className="h-0.5 flex-1 rounded-full bg-gradient-to-l from-brand-violet to-brand-rose" />
                    <ArrowLeft className="-ms-1 size-4 shrink-0 text-brand-rose ltr:rotate-180" />
                  </span>
                  <span className="line-clamp-2 max-w-[9rem] text-caption text-ink-muted">{pick(dive.topic)}</span>
                </div>
                <RouteEnd content={to} onGo={go} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* fields → episodes → sections */}
      <section aria-labelledby="map-fields-title" className="min-w-0">
        <h2 id="map-fields-title" className="text-h3 text-ink">{t('map.fields')}</h2>
        <p className="mt-1 max-w-[60ch] text-small text-ink-muted">{t('map.fields.hint')}</p>
        <div role="group" aria-label={t('map.fields')} className="mt-3 flex flex-wrap gap-2">
          {[null, ...lanes.map(([id]) => id)].map((id) => {
            const active = field === id
            const count = id ? lanes.find(([lane]) => lane === id)![1].length : episodes.length
            return (
              <button key={id ?? 'all'} type="button" aria-pressed={active} onClick={() => setField(id)}
                className={cn('pressable inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-small',
                  active ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-surface text-ink hover:border-line-strong')}>
                {id ? pick(catalogRepository.getCategory(id)?.title ?? { ar: id, en: id }) : t('map.allFields')}
                <span className="text-caption text-ink-muted tabular-nums">{count}</span>
              </button>
            )
          })}
        </div>

        {lanes.filter(([id]) => !field || field === id).map(([id, contents]) => (
          <Lane key={id} id={id} contents={contents} routes={routes} focus={focus} onGo={go} />
        ))}
      </section>
    </div>
  )
}

function RouteEnd({ content, onGo }: { content: Content; onGo: (id: string) => void }) {
  const pick = useLocalized()
  const program = catalogRepository.getProgram(content.programId)
  return (
    <button type="button" onClick={() => onGo(content.id)} className="pressable flex min-w-0 items-center gap-2 rounded-md p-1 text-start hover:bg-elevated">
      <ContentCover artworkId={content.id} tone={program?.tone} className="size-10 shrink-0 rounded-sm" />
      <span className="min-w-0">
        <span className="line-clamp-2 text-small font-medium text-ink">{pick(content.title)}</span>
        {program ? <span className="block truncate text-caption text-ink-muted">{pick(program.title)}</span> : null}
      </span>
    </button>
  )
}

function Lane({ id, contents, routes, focus, onGo }: { id: string; contents: readonly Content[]; routes: Route[]; focus: string | null; onGo: (id: string) => void }) {
  const pick = useLocalized()
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="mt-6" data-testid="map-lane">
      <h3 id={headingId} className="flex items-center gap-2 text-h4 text-ink">
        <span aria-hidden="true" className="brand-path size-2.5 rounded-full" />
        {pick(catalogRepository.getCategory(id)?.title ?? { ar: id, en: id })}
      </h3>
      <ul className="mt-3 grid gap-4 md:grid-cols-2">
        {contents.map((content) => (
          <EpisodeNode key={content.id} content={content} focused={focus === content.id}
            out={routes.filter((route) => route.from.id === content.id)} into={routes.filter((route) => route.to.id === content.id)} onGo={onGo} />
        ))}
      </ul>
    </section>
  )
}

function EpisodeNode({ content, focused, out, into, onGo }: { content: Content; focused: boolean; out: Route[]; into: Route[]; onGo: (id: string) => void }) {
  const t = useT()
  const pick = useLocalized()
  const program = catalogRepository.getProgram(content.programId)
  const sections = content.segments

  return (
    <li id={`map-${content.id}`} data-testid="map-episode" className={cn('scroll-mt-24 rounded-lg border border-line bg-surface p-3 transition-shadow sm:p-4', focused && 'ring-2 ring-focus')}>
      <div className="flex min-w-0 gap-3">
        <ContentCover artworkId={content.id} tone={program?.tone} className="size-14 shrink-0 rounded-md" />
        <div className="min-w-0">
          <Link to={paths.app.content(content.id)} className="text-body font-medium text-ink hover:text-accent-ink">{pick(content.title)}</Link>
          <p className="text-caption text-ink-muted">
            {program ? pick(program.title) : null} · <bdi dir="ltr" className="tabular-nums">{formatClock(content.audio?.durationMs ?? 0)}</bdi> · {t('map.sections').replace('{n}', String(sections.length))}
          </p>
        </div>
      </div>

      {out.map(({ to, dive }) => (
        <button key={dive.id} type="button" onClick={() => onGo(to.id)}
          className="pressable mt-3 flex w-full min-w-0 items-center gap-1.5 rounded-md bg-accent-soft px-2.5 py-2 text-start text-caption text-accent-ink">
          <GitFork className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0">{t('map.forksTo').replace('{time}', formatClock(dive.startMs))} <strong className="font-medium">{pick(to.title)}</strong></span>
        </button>
      ))}
      {into.map(({ from, dive }) => (
        <button key={dive.id} type="button" onClick={() => onGo(from.id)}
          className="pressable mt-2 flex w-full min-w-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-start text-caption text-ink-muted hover:bg-elevated">
          <GitFork className="size-3.5 shrink-0 rotate-180" aria-hidden="true" />
          <span className="min-w-0">{t('map.forkFrom')} <strong className="font-medium text-ink">{pick(from.title)}</strong></span>
        </button>
      ))}

      {sections.length ? (
        <details className="group mt-3">
          <summary className="min-h-11 cursor-pointer py-2.5 text-small font-medium text-ink">{t('map.showSections')}</summary>
          <ol className="space-y-1">
            {sections.map((section) => {
              // A fork authored at a section's displayed start (whole seconds) can sit a fraction before it.
              const fork = out.find(({ dive }) => dive.startMs + 1000 >= section.startMs && dive.startMs + 1000 < section.endMs)
              return (
                <li key={section.id}>
                  <SourcePlayback source={{ contentId: content.id, versionId: content.versionId, mediaId: content.audio?.id, atMs: section.startMs }}
                    label={`${t('map.listenFrom')} ${formatClock(section.startMs)}: ${pick(section.title)}`}
                    className="pressable flex w-full min-w-0 items-start gap-2 rounded-sm px-1.5 py-1.5 text-start hover:bg-elevated">
                    <Play className="mt-0.5 size-3.5 shrink-0 text-accent-ink" aria-hidden="true" />
                    <span className="min-w-0 flex-1 text-small text-ink">{pick(section.title)}</span>
                    {fork ? <GitFork className="mt-0.5 size-3.5 shrink-0 text-brand-rose" aria-label={t('map.hasFork')} /> : null}
                    <bdi dir="ltr" className="shrink-0 text-caption text-ink-muted tabular-nums">{formatClock(section.startMs)}</bdi>
                  </SourcePlayback>
                </li>
              )
            })}
          </ol>
        </details>
      ) : null}
    </li>
  )
}
