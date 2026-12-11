import type { ReactNode } from 'react'
import { LoaderCircle } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { cn } from '@/utils/cn'

/**
 * One shared layout for the spec's UI states (empty, error, not found, restricted…).
 * Each state passes its own icon, words and recovery action — spec ch.14:
 * "Use distinct messages and recovery actions".
 */
type StateViewProps = {
  icon: ReactNode
  title: string
  body?: string
  action?: ReactNode
  tone?: 'neutral' | 'error'
  /** 'h1' when the state replaces a whole page (not found, error…). */
  headingLevel?: 'h1' | 'h2'
  className?: string
}

export function StateView({ icon, title, body, action, tone = 'neutral', headingLevel = 'h2', className }: StateViewProps) {
  const Heading = headingLevel
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cn('mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center', className)}
    >
      <div
        className={cn(
          'mb-5 flex size-14 items-center justify-center rounded-md [&_svg]:size-7',
          tone === 'error' ? 'bg-error/12 text-error-ink' : 'bg-elevated text-ink-muted',
        )}
        aria-hidden="true"
      >
        {icon}
      </div>
      <Heading className="text-h3 text-ink text-balance">{title}</Heading>
      {body ? <p className="mt-2 text-body text-ink-muted text-pretty">{body}</p> : null}
      {action ? <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </div>
  )
}

export function LoadingView() {
  const t = useT()
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-24 text-ink-muted">
      <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
      <span className="text-body">{t('state.loading')}</span>
    </div>
  )
}
