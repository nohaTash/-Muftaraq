import type { ComponentProps } from 'react'
import { Link } from 'react-router'
import { cn } from '@/utils/cn'

/**
 * Explicit variants instead of boolean props (vercel-composition-patterns):
 * <Button variant="primary"> rather than <Button primary ghost small>.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost'
export type ButtonSize = 'md' | 'sm'

const base =
  'pressable inline-flex items-center justify-center gap-2 rounded-sm font-medium whitespace-nowrap select-none ' +
  'disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:shrink-0'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent shadow-sm hover:brightness-110',
  secondary: 'bg-surface text-ink border border-line hover:border-line-strong hover:bg-elevated',
  ghost: 'text-ink-muted hover:text-ink hover:bg-elevated',
}

const sizes: Record<ButtonSize, string> = {
  md: 'min-h-11 px-4 text-body [&_svg]:size-5', // 44px touch target (spec)
  sm: 'min-h-9 px-3 text-small [&_svg]:size-4',
}

export function buttonClasses(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string) {
  return cn(base, variants[variant], sizes[size], className)
}

type ButtonProps = ComponentProps<'button'> & { variant?: ButtonVariant; size?: ButtonSize }

export function Button({ variant, size, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }

/** Looks like a button, behaves like a link (navigation should be a real <a>). */
export function ButtonLink({ variant, size, className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />
}
