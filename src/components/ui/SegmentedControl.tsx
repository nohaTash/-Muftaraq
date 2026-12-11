import { useId, type ReactNode } from 'react'
import { cn } from '@/utils/cn'

/**
 * A row of mutually exclusive options. Built on native radio inputs, so arrow
 * keys, screen readers and forms work without extra code.
 * Generic <T> lets TypeScript check that `value` is one of the options.
 */
type Option<T extends string> = { value: T; label: string; icon?: ReactNode }

type SegmentedControlProps<T extends string> = {
  legend: string
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
}

export function SegmentedControl<T extends string>({ legend, options, value, onChange }: SegmentedControlProps<T>) {
  const name = useId()
  return (
    <fieldset>
      <legend className="mb-2 text-small font-medium text-ink">{legend}</legend>
      <div className="inline-flex flex-wrap gap-1 rounded-sm border border-line bg-canvas p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'relative inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xs px-3.5 text-body',
              'transition-colors duration-200 [&_svg]:size-4',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus',
              option.value === value
                ? 'bg-surface text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.icon}
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
