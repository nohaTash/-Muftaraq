import type { ReactNode } from 'react'

type DashboardKpiCardProps = {
  label: string
  value: number | string
  icon: ReactNode
}

export function DashboardKpiCard({ label, value, icon }: DashboardKpiCardProps) {
  return (
    <article className="studio-kpi grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 rounded-md border p-4">
      <span className="col-start-2 row-span-2 row-start-1 flex size-9 items-center justify-center rounded-full">
        {icon}
      </span>
      <p className="text-small font-medium text-ink">{label}</p>
      <p className="text-display-sm font-semibold leading-tight text-ink tabular-nums">{value}</p>
    </article>
  )
}