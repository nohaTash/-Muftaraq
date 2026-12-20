import { Building2, Headphones, Mic, type LucideIcon } from 'lucide-react'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'

/** Who MUFTARAQ is for: one line per audience. */
const people: ['listeners' | 'creators' | 'institutions', LucideIcon, string][] = [
  ['listeners', Headphones, 'text-brand-rose'],
  ['creators', Mic, 'text-brand-violet'],
  ['institutions', Building2, 'text-brand-blue'],
]

export function ForWhom() {
  const t = useT()
  return (
    <section aria-labelledby="for-whom-title" className="border-t border-line pt-12">
      <h2 id="for-whom-title" className="text-h2 text-ink">
        {t('welcome.forWhom.title')}
      </h2>
      <ul className="mt-8 grid gap-4 sm:grid-cols-3">
        {people.map(([key, Icon, tone]) => (
          <li key={key} className="flex gap-4 rounded-lg border border-line bg-surface p-5">
            <span aria-hidden="true" className={'grid size-12 shrink-0 place-items-center rounded-full bg-elevated ' + tone}>
              <Icon className="size-6" />
            </span>
            <div>
              <h3 className="text-h4 text-ink">{t(`welcome.forWhom.${key}.title` as TranslationKey)}</h3>
              <p className="mt-1 text-body text-ink-muted">{t(`welcome.forWhom.${key}.body` as TranslationKey)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
