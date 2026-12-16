import type { ReactNode } from 'react'

type DashboardPanelProps = {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}

export function DashboardPanel({ title, description, action, children, className = '' }: DashboardPanelProps) {
  return (
    <section aria-label={title} className={`rounded-md border border-line bg-surface p-4 shadow-sm sm:p-5 ${className}`}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-h4 font-semibold text-ink">{title}</h2>
          {description ? <p className="mt-1 text-small text-ink-muted">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
