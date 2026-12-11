import { PageHeader } from '@/components/layout/PageHeader'
import type { ReactNode } from 'react'
import { ContentCard } from '@/features/content/ContentCard'
import { ContentRow } from '@/features/content/ContentRow'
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

  const inProgress = (progress ?? [])
    .filter((p) => !p.completed && p.positionMs > 0)
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .flatMap((p) => {
      const content = catalogRepository.getContent(p.contentId)
      // Only content that can still be played (rights/audio may have been withdrawn).
      return content?.audio ? [{ content, pct: (p.positionMs / Math.max(p.durationMs, 1)) * 100 }] : []
    })

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <PageHeader title={t('screen.APP-01.title')} description={t('screen.APP-01.purpose')} />
        <BalanceMeter className="w-full max-w-xs" />
      </div>

      {inProgress.length > 0 ? (
        <Shelf title={t('home.continue')}>
          {inProgress.map(({ content, pct }) => (
            <ContentCard key={content.id} content={content} progressPct={pct} />
          ))}
        </Shelf>
      ) : null}

      <section aria-labelledby="programs-title">
        <h2 id="programs-title" className="text-h3 text-ink">
          {t('home.catalog')}
        </h2>
        <div className="mt-4 grid gap-x-8 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
          {catalogRepository.listPrograms().map((program) => (
            <div key={program.id}>
              <h3 className="flex items-center gap-2.5 border-b border-line pb-2 text-h4 text-ink">
                <span aria-hidden="true" className={cn('size-2 rounded-full', toneDot[program.tone])} />
                {pick(program.title)}
              </h3>
              <ul className="mt-2 flex flex-col">
                {contents
                  .filter((c) => c.programId === program.id)
                  .map((c) => (
                    <ContentRow key={c.id} content={c} />
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
