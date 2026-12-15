import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { useT } from '@/hooks/useT'
import { usePreferences } from '@/stores/preferencesStore'
import { cn } from '@/utils/cn'

const tabs = ['overview', 'knowledge', 'related'] as const
type Tab = (typeof tabs)[number]

export function ContentDetailsTabs({ overview, knowledge, related }: Record<Tab, ReactNode>) {
  const t = useT()
  const rtl = usePreferences((s) => s.locale === 'ar')
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const id = useId()
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const selected = tabs.find((tab) => tab === params.get('tab')) ?? 'overview'
  const panels = { overview, knowledge, related }

  function select(tab: Tab) {
    if (tab === selected) return
    const next = new URLSearchParams(params)
    if (tab === 'overview') next.delete('tab')
    else next.set('tab', tab)
    setParams(next, { replace: true, preventScrollReset: true, state })
  }

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const direction = rtl ? -1 : 1
    const targets: Partial<Record<string, number>> = {
      Home: 0,
      End: tabs.length - 1,
      ArrowRight: (index + direction + tabs.length) % tabs.length,
      ArrowLeft: (index - direction + tabs.length) % tabs.length,
    }
    const next = targets[event.key]
    if (next === undefined) return
    event.preventDefault()
    select(tabs[next])
    buttons.current[next]?.focus()
  }

  return (
    <div className="min-w-0">
      <div role="tablist" aria-label={t('details.tabs')} className="flex gap-x-2 overflow-x-auto border-b border-line sm:gap-x-5">
        {tabs.map((tab, index) => (
          <button
            key={tab}
            ref={(element) => { buttons.current[index] = element }}
            type="button"
            id={`${id}-${tab}-tab`}
            role="tab"
            aria-selected={selected === tab}
            aria-controls={`${id}-${tab}-panel`}
            tabIndex={selected === tab ? 0 : -1}
            onKeyDown={(event) => move(event, index)}
            onClick={() => select(tab)}
            className={cn('relative min-h-12 shrink-0 rounded-t-sm px-2.5 py-3 text-body font-semibold outline-offset-[-3px]! sm:px-4', selected === tab ? 'text-ink' : 'text-ink-muted hover:text-ink')}
          >
            {t(`details.tab.${tab}`)}
            {selected === tab ? <span aria-hidden="true" className="brand-path absolute inset-x-2.5 bottom-0 h-0.5 rounded-full" /> : null}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div key={tab} id={`${id}-${tab}-panel`} role="tabpanel" aria-labelledby={`${id}-${tab}-tab`} hidden={tab !== selected} tabIndex={0} className="rounded-sm pt-6 sm:pt-8">
          {panels[tab]}
        </div>
      ))}
    </div>
  )
}
