import { ArrowUpRight, Headphones } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { ContentMeta, ContentPlayButton } from '@/features/content/ContentActions'
import { ContentCard } from '@/features/content/ContentCard'
import { ContentCover } from '@/features/content/ContentCover'
import { ContentRow } from '@/features/content/ContentRow'
import { useProgressSnapshot } from '@/features/content/useProgress'
import { BalanceMeter } from '@/features/player/PlayerBits'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { canPlayContent, type Content, type Program } from '@/types/media'

export function HomeIntro() {
  const t = useT()
  return (
    <header className="grid items-end gap-5 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div>
        <h1 className="flex items-center gap-2 text-small font-semibold text-accent-ink">
          <span className="brand-path h-0.5 w-6 rounded-full" aria-hidden="true" />
          {t('screen.APP-01.title')}
        </h1>
        <p className="mt-2 max-w-[29ch] text-h2 font-bold text-balance text-ink min-[400px]:text-h1 sm:text-display lg:text-[2.85rem] lg:leading-[1.23]">{t('home.tagline')}</p>
      </div>
      <div className="flex min-w-0 items-start gap-3 rounded-md border border-line bg-surface p-3.5 sm:p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink"><Headphones className="size-4" aria-hidden="true" /></span>
        <BalanceMeter editorial className="min-w-0 flex-1" />
      </div>
    </header>
  )
}

export function FeaturedContent({ content }: { content: Content }) {
  const t = useT()
  const pick = useLocalized()
  const program = catalogRepository.getProgram(content.programId)

  return (
    <article aria-labelledby="home-featured-title" className="grid overflow-hidden rounded-lg border border-line bg-surface md:grid-cols-[1.12fr_1fr]">
      <ContentCover artworkId={content.id} tone={program?.tone} priority className="aspect-[16/10] w-full md:aspect-auto md:min-h-80" />
      <div className="flex min-w-0 flex-col justify-center gap-4 p-5 sm:p-7 lg:p-9 xl:p-10">
        <p className="text-caption font-semibold text-accent-ink">{t('home.featured')}</p>
        <div className="space-y-2">
          <h2 id="home-featured-title" className="text-h1 text-balance text-ink xl:text-display">{pick(content.title)}</h2>
          {program ? <p className="text-small font-medium text-accent-ink">{pick(program.title)}</p> : null}
          <p className="max-w-[48ch] text-body-lg text-ink-muted">{pick(content.description)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ContentMeta content={content} />
          {content.audio ? <a className="text-caption text-accent-ink underline underline-offset-2" aria-label={`${t('source.open')}: ${content.audio.license.name}`} href={content.audio.license.sourceUrl} target="_blank" rel="noreferrer">{content.audio.license.name}</a> : null}
        </div>
        <div className="flex flex-wrap items-start gap-2.5">
          <ContentPlayButton content={content} />
          <ButtonLink to={paths.app.content(content.id)} variant="secondary" className="rounded-full px-5">
            {t('home.details')}
            <ArrowUpRight className="rtl:-scale-x-100" aria-hidden="true" />
          </ButtonLink>
        </div>
      </div>
    </article>
  )
}

export function ContinueListening() {
  const t = useT()
  const { progress, failed, retryRead } = useProgressSnapshot()
  const items = (progress ?? [])
    .filter((item) => !item.completed && item.positionMs > 0)
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .flatMap((item) => {
      const content = catalogRepository.getContent(item.contentId)
      return canPlayContent(content) ? [{ content, progress: item }] : []
    })

  if (!failed && items.length === 0) return null
  return (
    <section aria-labelledby="home-continue-title" className="border-t border-line pt-5">
      <h2 id="home-continue-title" className="text-h2 text-ink">{t('home.continue')}</h2>
      {failed ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 text-small text-ink-muted">
          <p role="status">{t('home.progressUnavailable')}</p>
          {retryRead ? <button type="button" onClick={retryRead} className="min-h-11 text-accent-ink underline underline-offset-2">{t('state.retry')}</button> : null}
        </div>
      ) : null}
      {items.length ? (
        <div className="-mx-4 mt-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
          {items.map((item) => <ContentCard key={item.content.id} {...item} className="w-full max-w-lg shrink-0 snap-start" />)}
        </div>
      ) : null}
    </section>
  )
}

export function EditorialShelf({ id, title, contents }: { id: string; title: string; contents: readonly Content[] }) {
  if (!contents.length) return null
  return (
    <section aria-labelledby={id} className="border-t border-line pt-5">
      <h2 id={id} className="text-h2 text-ink">{title}</h2>
      <div className="-mx-4 mt-4 grid snap-x auto-cols-[minmax(0,76%)] grid-flow-col gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:auto-cols-[minmax(0,42%)] sm:px-6 md:mx-0 md:grid-flow-row md:grid-cols-3 md:px-0 lg:gap-5">
        {contents.map((content) => <ContentCard key={content.id} content={content} className="snap-start" />)}
      </div>
    </section>
  )
}

export function ProgramIndex({ programs, contents }: { programs: readonly Program[]; contents: readonly Content[] }) {
  const t = useT()
  const pick = useLocalized()
  return (
    <section aria-labelledby="home-programs-title" className="border-t border-line pt-5">
      <h2 id="home-programs-title" className="text-h2 text-ink">{t('home.catalog')}</h2>
      {contents.length ? (
        <div className="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2">
          {programs.map((program) => {
            const episodes = contents.filter((content) => content.programId === program.id)
            if (!episodes.length) return null
            return (
              <div key={program.id} className="min-w-0 border-t border-line py-3">
                <h3 className="flex items-center gap-3 text-h4 text-ink">
                  <ContentCover artworkId={program.id} tone={program.tone} className="size-10 shrink-0 rounded-sm" />
                  {pick(program.title)}
                </h3>
                <ul className="mt-1 divide-y divide-line">{episodes.map((episode) => <ContentRow key={episode.id} content={episode} showProgram={false} />)}</ul>
              </div>
            )
          })}
        </div>
      ) : <p role="status" className="mt-2 text-small text-ink-muted">{t('home.catalogUnavailable')}</p>}
    </section>
  )
}
