import { ArrowLeft, ArrowRight, Building2, Check, Headphones } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'
import { DEFAULT_WORKSPACE_ID, paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import { cn } from '@/utils/cn'

/** What each platform gives you, in three points, with a way in. */
export function PlatformsOverview() {
  const t = useT()
  const rtl = usePreferences((s) => s.locale) === 'ar'
  const Arrow = rtl ? ArrowLeft : ArrowRight
  const columns = [
    { key: 'app', icon: Headphones, title: t('brand.app'), body: t('welcome.platforms.app.body'), cta: t('welcome.platforms.app.cta'), to: paths.app.home, tone: 'text-brand-rose', bar: 'bg-brand-rose' },
    { key: 'studio', icon: Building2, title: t('brand.studio'), body: t('welcome.platforms.studio.body'), cta: t('welcome.platforms.studio.cta'), to: paths.studio.section(DEFAULT_WORKSPACE_ID, 'overview'), tone: 'text-brand-blue', bar: 'bg-brand-blue' },
  ] as const
  return (
    <section aria-labelledby="platforms-title" className="border-t border-line pt-12">
      <h2 id="platforms-title" className="text-h2 text-ink">
        {t('welcome.platforms.title')}
      </h2>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {columns.map((c) => {
          const Icon = c.icon
          return (
            <article key={c.key} className="relative flex flex-col gap-4 overflow-hidden rounded-lg border border-line bg-surface p-6 shadow-sm">
              <span aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-1', c.bar)} />
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className={cn('grid size-12 place-items-center rounded-md bg-elevated', c.tone)}>
                  <Icon className="size-6" />
                </span>
                <div>
                  <h3 className="text-h3 text-ink">{c.title}</h3>
                  <p className="text-body text-ink-muted">{c.body}</p>
                </div>
              </div>
              <ul className="flex flex-col gap-2.5">
                {[1, 2, 3].map((n) => (
                  <li key={n} className="flex items-start gap-2.5 text-body text-ink">
                    <Check aria-hidden="true" className={cn('mt-1 size-4 shrink-0', c.tone)} />
                    {t(`welcome.platforms.${c.key}.point${n}` as TranslationKey)}
                  </li>
                ))}
              </ul>
              <ButtonLink to={c.to} className="group mt-auto w-fit">
                {c.cta}
                <Arrow aria-hidden="true" />
              </ButtonLink>
            </article>
          )
        })}
      </div>
    </section>
  )
}
