import { useId, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { cn } from '@/utils/cn'

const read = (key: string) => {
  try {
    return localStorage.getItem(`muftaraq:panel:${key}`) === 'collapsed'
  } catch {
    return false
  }
}
const write = (key: string, collapsed: boolean) => {
  try {
    localStorage.setItem(`muftaraq:panel:${key}`, collapsed ? 'collapsed' : 'open')
  } catch {
    // storage unavailable (private mode): the choice simply isn't remembered
  }
}

/**
 * A panel whose body can be folded away so only its title row stays visible.
 * The choice is remembered per panel on this device.
 */
export function CollapsiblePanel({ storageKey, icon, title, aside, children, className }: {
  storageKey: string
  icon: ReactNode
  title: string
  /** Small content shown next to the title (e.g. a status label). */
  aside?: ReactNode
  children: ReactNode
  className?: string
}) {
  const t = useT()
  const id = useId()
  const [collapsed, setCollapsed] = useState(() => read(storageKey))
  const toggle = () => {
    setCollapsed((value) => {
      write(storageKey, !value)
      return !value
    })
  }
  return (
    <section aria-labelledby={`${id}-title`} className={cn('min-w-0 rounded-lg border border-line bg-surface', className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 sm:px-4">
        <h2 id={`${id}-title`} className="flex items-center gap-2 text-h4 text-ink [&_svg]:size-5 [&_svg]:text-accent-ink">
          {icon}
          {title}
        </h2>
        {aside}
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-controls={`${id}-body`}
          aria-label={`${collapsed ? t('k.panel.expand') : t('k.panel.collapse')}: ${title}`}
          title={collapsed ? t('k.panel.expand') : t('k.panel.collapse')}
          className="pressable ms-auto inline-flex size-9 items-center justify-center rounded-sm text-ink-muted hover:bg-elevated hover:text-ink"
        >
          <ChevronDown className={cn('size-5 transition-transform duration-200', collapsed && 'rotate-180')} aria-hidden="true" />
        </button>
      </div>
      <div id={`${id}-body`} hidden={collapsed} className="border-t border-line">
        {children}
      </div>
    </section>
  )
}
