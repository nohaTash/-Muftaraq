import { PageHeader } from '@/components/layout/PageHeader'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Play, Search, X } from 'lucide-react'
import { ContentCover } from '@/features/content/ContentCover'
import { audioEngine } from '@/features/player/audioEngine'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import { formatMinutes } from '@/hooks/useLocalized'
import { ContentCard } from '@/features/content/ContentCard'
import { useAllProgress } from '@/features/content/useProgress'
import { BalanceMeter } from '@/features/player/PlayerBits'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { cn } from '@/utils/cn'

// Full class names so Tailwind can find them (it can't see `bg-brand-${tone}`).
const toneDot = { blue: 'bg-brand-blue', violet: 'bg-brand-violet', rose: 'bg-brand-rose' } as const

/** Horizontal shelf with keyboard-scrollable overflow. */
function Shelf({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="text-h3 text-ink">{title}</h2>
      <div className="-mx-4 mt-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        {children}
      </div>
    </section>
  )
}

/**
 * Home (APP-01) — Phase 02 scope: daily balance, continue listening (real
 * progress only — new users see no fake history), programs with their episodes.
 * Search, deferred, journeys, recommendations-with-reasons and AI entry arrive
 * with their phases.
 */
export default function HomePage() {
  const t = useT()
  const pick = useLocalized()
  const progress = useAllProgress()
  const contents = catalogRepository.listContents()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const programs = catalogRepository.listPrograms()
  const categoryIds = [...new Set(programs.flatMap((p) => p.categoryIds))]
  const normalize = (value: string) => value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/ـ/g, '').trim()
  const term = normalize(query)
  const filtering = Boolean(term || category)
  const matches = contents.filter((content) => {
    const program = catalogRepository.getProgram(content.programId)
    if (category && !program?.categoryIds.includes(category)) return false
    const fields = [content.title.ar, content.title.en, content.description.ar, content.description.en, program?.title.ar ?? '', program?.title.en ?? '']
    return !term || normalize(fields.join(' ')).includes(term)
  })
  const locale = usePreferences((s) => s.locale)
  const featured = contents.find((content) => content.audio)
  const featuredProgram = featured && catalogRepository.getProgram(featured.programId)

  const inProgress = (progress ?? [])
    .filter((p) => !p.completed && p.positionMs > 0)
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .flatMap((p) => {
      const content = catalogRepository.getContent(p.contentId)
      // Only content that can still be played (rights/audio may have been withdrawn).
      return content?.audio ? [{ content, pct: (p.positionMs / Math.max(p.durationMs, 1)) * 100 }] : []
    })

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 pb-6 lg:gap-14">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <PageHeader title={t('screen.APP-01.title')} description={t('screen.APP-01.purpose')} />
        <BalanceMeter className="w-full max-w-xs" />
      </div>

      <section aria-label={t('home.search')} className="flex min-w-0 flex-col gap-4">
        <div role="search" className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-elevated px-4 focus-within:ring-2 focus-within:ring-brand-violet">
          <Search className="size-5 shrink-0 text-ink-muted" aria-hidden="true" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t('home.search')} placeholder={t('home.search')} className="min-w-0 flex-1 bg-transparent py-3 text-body text-ink outline-none placeholder:text-ink-muted" />
          {query ? <button type="button" onClick={() => setQuery('')} aria-label={t('home.clearSearch')} className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-canvas"><X className="size-5" aria-hidden="true" /></button> : null}
        </div>
        <div role="group" aria-label={t('home.categories')} className="flex flex-wrap gap-2">
          {[null, ...categoryIds].map((id) => {
            const item = id ? catalogRepository.getCategory(id) : undefined
            if (id && !item) return null
            return <button key={id ?? 'all'} type="button" aria-pressed={category === id} onClick={() => setCategory(id)} className={cn('min-h-11 rounded-full border px-4 text-body font-medium', category === id ? 'border-ink bg-ink text-canvas' : 'border-line text-ink hover:bg-elevated')}>{item ? pick(item.title) : t('home.all')}</button>
          })}
        </div>
      </section>

      {filtering ? (
        <section aria-label={t('home.results')}>
          <h2 className="text-h3 text-ink">{t('home.results')}</h2>
          <p role="status" className="mt-2 text-caption text-ink-muted">{matches.length === 0 ? t('home.noResults') : matches.length}</p>
          <div className="mt-4 flex flex-wrap gap-4">
            {matches.map((content) => <ContentCard key={content.id} content={content} />)}
          </div>
        </section>
      ) : null}

      {!filtering && featured && featured.audio ? (
        <section aria-label={pick(featured.title)} className="grid overflow-hidden rounded-2xl bg-elevated md:grid-cols-2">
          <ContentCover tone={featuredProgram?.tone ?? 'blue'} seed={2} className="aspect-[16/10] w-full md:aspect-auto md:min-h-80" />
          <div className="flex flex-col justify-center gap-4 p-6 sm:p-8 lg:p-12">
            <p className="text-caption font-medium text-ink-muted">{featuredProgram ? pick(featuredProgram.title) : t('content.real')}</p>
            <h2 className="text-3xl font-bold leading-tight text-ink sm:text-4xl">{pick(featured.title)}</h2>
            <p className="line-clamp-3 text-body text-ink-muted">{pick(featured.description)}</p>
            <p className="text-caption text-ink-muted">{formatMinutes(featured.audio.durationMs, locale)} · {t('content.real')}</p>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" onClick={() => void audioEngine.start(featured)} className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-6 py-3 font-medium text-canvas">
                <Play className="size-4" fill="currentColor" aria-hidden="true" />{t('content.play')}
              </button>
              <Link to={paths.app.content(featured.id)} className="inline-flex min-h-11 items-center rounded-md px-3 text-body font-medium text-ink underline underline-offset-4">{t('content.about')}</Link>
            </div>
          </div>
        </section>
      ) : null}

      {!filtering && inProgress.length > 0 ? (
        <Shelf title={t('home.continue')}>
          {inProgress.map(({ content, pct }) => (
            <ContentCard key={content.id} content={content} progressPct={pct} />
          ))}
        </Shelf>
      ) : null}

      {!filtering ? <section aria-labelledby="programs-title">
        <h2 id="programs-title" className="text-h3 text-ink">
          {t('home.catalog')}
        </h2>
        <div className="mt-6 flex flex-col gap-10">
          {catalogRepository.listPrograms().map((program) => (
            <div key={program.id}>
              <h3 className="flex items-center gap-2.5 border-b border-line pb-3 text-h4 text-ink">
                <span aria-hidden="true" className={cn('size-2 rounded-full', toneDot[program.tone])} />
                {pick(program.title)}
              </h3>
              <div className="mt-5 flex snap-x gap-5 overflow-x-auto pb-3">
                {contents
                  .filter((c) => c.programId === program.id)
                  .map((c) => (
                    <ContentCard key={c.id} content={c} />
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section> : null}
    </div>
  )
}
