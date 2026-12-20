import { useId } from 'react'
import { useSearchParams } from 'react-router'
import { PageHeader } from '@/components/layout/PageHeader'
import { MyKnowledge } from '@/features/knowledge/MyKnowledge'
import { MyKnowledgeMap } from '@/features/knowledge/KnowledgeRelations'
import { useT } from '@/hooks/useT'
import { DeferredExploration } from '@/features/branching/DeferredExploration'
import { PersonalPath } from '@/features/home/PersonalPath'

const tabs = ['map', 'library', 'journey', 'deferred'] as const
type KnowledgeTab = typeof tabs[number]

export default function KnowledgePage() {
  const t = useT()
  const id = useId()
  const [params, setParams] = useSearchParams()
  const active = tabs.find((tab) => tab === params.get('tab')) ?? 'map'
  const select = (tab: KnowledgeTab) => setParams({ tab }, { preventScrollReset: true })
  const panels = {
    map: <MyKnowledgeMap />,
    library: <MyKnowledge />,
    journey: <PersonalPath detailed />,
    deferred: <DeferredExploration showRecovery />,
  }
  return (
    <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
      <PageHeader title={t('screen.APP-07.title')} description={t('screen.APP-07.purpose')} />
      <div role="tablist" aria-label={t('screen.APP-07.title')}
        className="grid grid-cols-2 gap-1.5 rounded-lg border border-line bg-surface p-1.5 sm:flex sm:flex-wrap">
        {tabs.map((tab, index) => (
          <button key={tab} id={`${id}-tab-${tab}`} type="button" role="tab"
            aria-selected={active === tab} aria-controls={`${id}-panel-${tab}`} tabIndex={active === tab ? 0 : -1}
            className="min-h-11 min-w-0 rounded-md px-3 py-2 text-start text-small font-medium text-ink-muted [overflow-wrap:anywhere] hover:bg-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-selected:bg-accent-soft aria-selected:text-accent-ink"
            onClick={() => select(tab)}
            onKeyDown={(event) => {
              const direction = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1
              const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 :
                event.key === 'ArrowRight' ? index + direction : event.key === 'ArrowLeft' ? index - direction : undefined
              if (next === undefined) return
              event.preventDefault()
              const destination = tabs[(next + tabs.length) % tabs.length]
              document.getElementById(`${id}-tab-${destination}`)?.focus()
              select(destination)
            }}>
            {t(`k.tab.${tab}`)}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <section key={tab} role="tabpanel" id={`${id}-panel-${tab}`} aria-labelledby={`${id}-tab-${tab}`}
          hidden={active !== tab} tabIndex={0}>
          {tab !== 'map' || active === tab ? panels[tab] : null}
        </section>
      ))}
    </div>
  )
}
