import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/utils/cn'

type IconButtonProps = Omit<ComponentProps<'button'>, 'aria-label' | 'children'> & {
  /** Required: icon-only buttons must have an accessible name. */
  label: string
  icon: ReactNode
}

export function IconButton({ label, icon, className, type = 'button', ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'pressable inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-ink-muted',
        'hover:bg-elevated hover:text-ink disabled:opacity-50 [&_svg]:size-5',
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  )
}
