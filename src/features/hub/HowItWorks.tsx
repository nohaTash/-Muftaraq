import { FileText, GitFork, Network, Tags, type LucideIcon } from 'lucide-react'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'

/**
 * The 4-stage pipeline from the project presentation, as four cards on one path.
 * It is a real sequence, so the numbers and the connecting line are justified here.
 */
const steps: [1 | 2 | 3 | 4, LucideIcon][] = [
  [1, FileText],
  [2, Tags],
  [3, Network],
  [4, GitFork],
]

export function HowItWorks() {
  const t = useT()
  return (
    <section aria-labelledby="how-title" className="border-t border-line pt-12">
      <h2 id="how-title" className="text-h2 text-ink">
        {t('welcome.how.title')}
      </h2>
      <p className="mt-1.5 max-w-[60ch] text-body-lg text-ink-muted">{t('welcome.how.lead')}</p>
      <ol className="relative mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* the path that ties the cards together (desktop) */}
        <span aria-hidden="true" className="brand-path absolute inset-x-8 top-[38px] hidden h-0.5 opacity-50 lg:block" />
        {steps.map(([n, Icon]) => (
          <li key={n} className="relative flex flex-col gap-3 rounded-lg border border-line bg-surface p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span aria-hidden="true" className="grid size-10 place-items-center rounded-md bg-elevated text-brand-violet">
                <Icon className="size-5" />
              </span>
              <span aria-hidden="true" className="brand-path grid size-7 place-items-center rounded-full text-caption font-semibold text-white tabular-nums">
                {n}
              </span>
            </div>
            <h3 className="text-h4 text-ink">{t(`welcome.how.${n}.title` as TranslationKey)}</h3>
            <p className="text-body text-ink-muted">{t(`welcome.how.${n}.body` as TranslationKey)}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
