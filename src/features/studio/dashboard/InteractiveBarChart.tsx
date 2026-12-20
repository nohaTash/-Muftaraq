import { useT } from '@/hooks/useT'

export type BarChartItem = {
  id: string
  label: string
  value: number
}

type InteractiveBarChartProps = {
  items: BarChartItem[]
  selectedId: string | null
  onSelect: (id: string) => void
  emptyLabel: string
}

export function InteractiveBarChart({ items, selectedId, onSelect, emptyLabel }: InteractiveBarChartProps) {
  const t = useT()
  const maxValue = Math.max(...items.map((item) => item.value), 1)

  if (!items.some((item) => item.value > 0)) {
    return <p className="rounded-sm bg-elevated p-4 text-small text-ink-muted">{emptyLabel}</p>
  }

  return (
    <div className="studio-bars grid gap-0.5">
      {items.map((item) => {
        const selected = selectedId === item.id
        return (
          <button
            key={item.id}
            data-priority={item.id}
            type="button"
            aria-pressed={selected}
            aria-label={`${item.label}: ${item.value}`}
            onClick={() => onSelect(item.id)}
            className={`grid min-h-10 grid-cols-[minmax(6.5rem,8rem)_minmax(0,1fr)_2rem] items-center gap-3 rounded-sm px-2 text-start transition-colors hover:bg-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${selected ? 'bg-accent-soft' : ''}`}
          >
            <span className={`truncate text-small ${selected ? 'font-semibold text-ink' : 'text-ink-muted'}`}>{item.label}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-elevated" aria-hidden="true">
              <span
                className="studio-fill block h-full rounded-full transition-[width] duration-300"
                style={{ width: `${(item.value / maxValue) * 100}%` }}
              />
            </span>
            <span className="text-end text-small font-medium tabular-nums text-ink">{item.value}</span>
          </button>
        )
      })}
      <p className="sr-only" aria-live="polite">
        {selectedId ? t('studio.dashboard.chartFilterActive') : t('studio.dashboard.chartFilterHint')}
      </p>
    </div>
  )
}
