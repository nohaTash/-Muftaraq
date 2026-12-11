import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'

/**
 * The 4-stage pipeline from the project presentation. It is a real sequence,
 * so numbered nodes on one continuous line are justified here.
 */
const steps = [1, 2, 3, 4] as const

export function HowItWorks() {
  const t = useT()
  return (
    <section aria-labelledby="how-title" className="border-t border-line pt-12">
      <h2 id="how-title" className="text-h2 text-ink">
        {t('welcome.how.title')}
      </h2>
      <ol className="relative mt-8 grid gap-8 sm:grid-cols-4 sm:gap-6">
        {/* the connecting path (horizontal on desktop, vertical on mobile) */}
        <span
          aria-hidden="true"
          className="brand-path absolute top-0 bottom-0 start-[11px] w-0.5 opacity-60 sm:top-[11px] sm:bottom-auto sm:start-0 sm:end-0 sm:h-0.5 sm:w-auto"
        />
        {steps.map((n) => (
          <li key={n} className="relative ps-10 sm:ps-0 sm:pt-10">
            <span
              aria-hidden="true"
              className="absolute top-0 start-0 flex size-6 items-center justify-center rounded-full border-2 border-brand-violet bg-canvas text-caption font-semibold text-ink tabular-nums"
            >
              {n}
            </span>
            <h3 className="text-h4 text-ink">{t(`welcome.how.${n}.title` as TranslationKey)}</h3>
            <p className="mt-1 text-body text-ink-muted">{t(`welcome.how.${n}.body` as TranslationKey)}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
