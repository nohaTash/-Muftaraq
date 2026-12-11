import type { ReactNode } from 'react'

type PageHeaderProps = {
  title: string
  description?: string
  /** Buttons shown at the inline-end of the header. */
  actions?: ReactNode
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-h2 text-ink lg:text-h1 text-balance">{title}</h1>
        {description ? <p className="mt-1.5 max-w-[60ch] text-body-lg text-ink-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
    </header>
  )
}
