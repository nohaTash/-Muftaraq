import type { ReactNode } from 'react'
import { Construction } from 'lucide-react'
import { screens } from '@/data/screens'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'
import type { ScreenId } from '@/types/screen'
import { PageHeader } from './PageHeader'

/**
 * Honest placeholder for a screen whose phase hasn't started:
 * real title + purpose, the phase that will build it, and its linked features.
 * It never shows invented data (spec ch.16: "no fabricated data").
 */
type ScreenScaffoldProps = {
  screenId: ScreenId
  /** Optional working content that already exists for this screen. */
  children?: ReactNode
}

export function ScreenScaffold({ screenId, children }: ScreenScaffoldProps) {
  const t = useT()
  const screen = screens[screenId]

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t(`screen.${screenId}.title` as TranslationKey)}
        description={t(`screen.${screenId}.purpose` as TranslationKey)}
      />

      {children}

      <section
        aria-labelledby={`${screenId}-status`}
        className="relative overflow-hidden rounded-md border border-dashed border-line-strong/60 bg-surface p-5 sm:p-6"
      >
        <div className="flex items-start gap-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-elevated text-ink-muted">
            <Construction className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={`${screenId}-status`} className="text-h4 text-ink">
              {t('scaffold.status')}
            </h2>
            <p className="mt-1 text-body text-ink-muted">{t('scaffold.note')}</p>

            <dl className="mt-5 grid gap-x-8 gap-y-4 text-body sm:grid-cols-2">
              <div>
                <dt className="text-caption text-ink-muted">{t('scaffold.plannedIn')}</dt>
                <dd className="mt-1 font-medium text-ink">{t(`phase.${screen.phase}` as TranslationKey)}</dd>
              </div>
              <div>
                <dt className="text-caption text-ink-muted">{t('scaffold.route')}</dt>
                <dd className="mt-1">
                  <code dir="ltr" className="rounded-xs bg-elevated px-1.5 py-0.5 font-mono text-small text-ink">
                    {screen.route}
                  </code>
                  <span className="ms-2 text-small text-ink-muted">{screenId}</span>
                </dd>
              </div>
            </dl>

            {screen.features.length > 0 ? (
              <div className="mt-5">
                <h3 className="text-caption text-ink-muted">{t('scaffold.features')}</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {screen.features.map((f) => (
                    <li
                      key={f}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-small text-ink"
                    >
                      <span className="text-caption text-ink-muted">{f}</span>
                      {t(`feature.${f}` as TranslationKey)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  )
}
