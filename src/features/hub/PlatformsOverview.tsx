import { useT } from '@/hooks/useT'
import { appNav, studioNav } from '@/routes/navigation'
import { cn } from '@/utils/cn'

/** What's inside each platform — its real sections, straight from the navigation config. */
export function PlatformsOverview() {
  const t = useT()
  const columns = [
    { key: 'app', title: t('brand.app'), body: t('welcome.platforms.app.body'), items: appNav.map((n) => n.labelKey), tone: 'bg-brand-rose' },
    {
      key: 'studio',
      title: t('brand.studio'),
      body: t('welcome.platforms.studio.body'),
      items: studioNav.map((n) => n.labelKey),
      tone: 'bg-brand-blue',
    },
  ]
  return (
    <section aria-labelledby="platforms-title" className="border-t border-line pt-12">
      <h2 id="platforms-title" className="text-h2 text-ink">
        {t('welcome.platforms.title')}
      </h2>
      <div className="mt-8 grid gap-10 sm:grid-cols-2">
        {columns.map((c) => (
          <div key={c.key}>
            <h3 className="flex items-center gap-2.5 text-h4 text-ink">
              <span aria-hidden="true" className={cn('h-0.5 w-6 rounded-full', c.tone)} />
              {c.title}
            </h3>
            <p className="mt-1 text-body text-ink-muted">{c.body}</p>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-body text-ink">
              {c.items.map((k) => (
                <li key={k}>{t(k)}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
