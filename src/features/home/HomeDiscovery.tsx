import { useRef } from 'react'
import { LayoutGrid, Search, X } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { ContentCover } from '@/features/content/ContentCover'
import { ContentRow } from '@/features/content/ContentRow'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { usePreferences } from '@/stores/preferencesStore'
import type { Category, Content } from '@/types/media'
import { cn } from '@/utils/cn'

interface HomeDiscoveryProps {
  query: string
  categoryId: string | null
  categories: readonly Category[]
  results: readonly Content[] | null
  onQueryChange: (query: string) => void
  onCategoryChange: (id: string | null) => void
}

export function HomeDiscovery({ query, categoryId, categories, results, onQueryChange, onCategoryChange }: HomeDiscoveryProps) {
  const t = useT()
  const pick = useLocalized()
  const locale = usePreferences((s) => s.locale)
  const input = useRef<HTMLInputElement>(null)

  return (
    <section aria-label={t('home.discovery')} className="min-w-0">
      <div role="search" className="flex min-h-14 items-center gap-3 rounded-md border border-line bg-surface ps-4 pe-1.5 focus-within:border-focus focus-within:ring-2 focus-within:ring-focus">
        <Search className="size-5 shrink-0 text-accent-ink" aria-hidden="true" />
        <input
          ref={input}
          type="search"
          dir={query ? 'auto' : locale === 'ar' ? 'rtl' : 'ltr'}
          value={query}
          aria-label={t('home.search')}
          aria-describedby="home-search-scope"
          placeholder={t('home.search')}
          onChange={(event) => onQueryChange(event.target.value)}
          className="min-w-0 flex-1 appearance-none bg-transparent py-3 text-start text-body-lg text-ink focus:outline-none placeholder:text-ink-muted [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <IconButton label={t('home.clearSearch')} icon={<X aria-hidden="true" />} onClick={() => {
            onQueryChange('')
            input.current?.focus()
          }} />
        ) : null}
      </div>
      <p id="home-search-scope" className="mt-2 text-caption text-ink-muted">{t('home.searchScope')}</p>
      <fieldset className="mt-4 min-w-0">
        <legend className="sr-only">{t('home.categories')}</legend>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0">
          <CategoryCard name={t('home.all')} selected={categoryId === null} onSelect={() => onCategoryChange(null)} />
          {categories.map((category) => (
            <CategoryCard key={category.id} id={category.id} name={pick(category.title)} selected={categoryId === category.id} onSelect={() => onCategoryChange(category.id)} />
          ))}
        </div>
      </fieldset>

      <p role="status" className="sr-only">
        {results?.length ? `${t('home.results')}: ${new Intl.NumberFormat(locale).format(results.length)}` : results ? t('home.noResults') : ''}
      </p>
      {results ? (
        <section aria-labelledby="home-results-title" className="mt-3 border-b border-line pb-6">
          <h2 id="home-results-title" className="text-h4 text-ink">{t('home.results')}</h2>
          {results.length ? (
            <ul className="grid min-w-0 gap-x-8 divide-y divide-line md:grid-cols-2 md:divide-y-0">
              {results.map((content) => <ContentRow key={content.id} content={content} />)}
            </ul>
          ) : (
            <div className="mt-2 text-small text-ink-muted">
              <p>{t('home.noResults')}</p>
              <p>{t('home.noResultsHint')}</p>
            </div>
          )}
        </section>
      ) : null}
    </section>
  )
}

function CategoryCard({ id, name, selected, onSelect }: { id?: string; name: string; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'pressable flex min-h-11 shrink-0 items-center gap-2 rounded-full border py-1 ps-1 pe-3 text-small font-medium',
        selected ? 'border-ink bg-ink text-canvas' : 'border-line bg-surface text-ink hover:border-line-strong',
      )}
    >
      {id ? <ContentCover artworkId={id} className="size-8 shrink-0 rounded-full" /> : (
        <span className="grid size-8 place-items-center"><LayoutGrid className="size-4" aria-hidden="true" /></span>
      )}
      {name}
    </button>
  )
}
