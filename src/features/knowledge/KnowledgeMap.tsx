import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { KnowledgeIndex, KnowledgeRelation, RelationType } from '@/types/knowledge'
import { cn } from '@/utils/cn'
import { lookup } from './engine'

/**
 * Knowledge map (public scope): every indexed episode is an arc of the circle, each passage a point on
 * its arc in time order, each detected relation a chord between two points. Dashed = automatic, unreviewed
 * (spec ch.15: suggested edges dashed). The relations list next to it is the accessible alternative.
 */
const stroke: Record<RelationType, string> = {
  similar: 'var(--mf-accent)',
  complementary: 'var(--mf-success)',
  different: 'var(--mf-warning)',
}
const SIZE = 360
const C = SIZE / 2
const R = 140

export function KnowledgeMap({ index, relations, selected, onSelect }: {
  index: KnowledgeIndex
  relations: readonly KnowledgeRelation[]
  selected: string | null
  onSelect: (id: string) => void
}) {
  const t = useT()
  const pick = useLocalized()
  const l = lookup(index)
  const episodes = index.episodes.filter((e) => e.passageCount > 0)
  const gap = 0.12
  const span = (Math.PI * 2) / Math.max(episodes.length, 1)
  const point = new Map<string, { x: number; y: number }>()
  const arcs = episodes.map((e, i) => {
    const start = i * span + gap / 2 - Math.PI / 2
    const end = (i + 1) * span - gap / 2 - Math.PI / 2
    const passages = l.byContent.get(e.contentId) ?? []
    passages.forEach((p, k) => {
      const a = start + ((end - start) * (k + 0.5)) / passages.length
      point.set(p.id, { x: C + R * Math.cos(a), y: C + R * Math.sin(a) })
    })
    const mid = (start + end) / 2
    const large = end - start > Math.PI ? 1 : 0
    const p0 = { x: C + R * Math.cos(start), y: C + R * Math.sin(start) }
    const p1 = { x: C + R * Math.cos(end), y: C + R * Math.sin(end) }
    return {
      e,
      d: `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A${R} ${R} 0 ${large} 1 ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`,
      label: { x: C + (R + 22) * Math.cos(mid), y: C + (R + 22) * Math.sin(mid) },
      title: catalogRepository.getContent(e.contentId)?.title,
    }
  })

  return (
    <figure className="min-w-0">
      <svg viewBox={`-40 -10 ${SIZE + 80} ${SIZE + 20}`} className="mx-auto block w-full max-w-md" role="group" aria-label={t('k.map.title')}>
        {arcs.map((a) => (
          <g key={a.e.contentId}>
            <path d={a.d} fill="none" stroke="var(--mf-line-strong)" strokeWidth="6" strokeLinecap="round" />
            <text x={a.label.x} y={a.label.y} textAnchor="middle" dominantBaseline="middle" className="fill-ink-muted text-[11px]">
              {a.title ? pick(a.title) : a.e.contentId}
            </text>
          </g>
        ))}
        {relations.map((r) => {
          const p = point.get(r.a)
          const q = point.get(r.b)
          if (!p || !q) return null
          const active = selected === r.id
          return (
            <path
              key={r.id}
              d={`M${p.x.toFixed(1)} ${p.y.toFixed(1)} Q${C} ${C} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`}
              fill="none"
              stroke={stroke[r.type]}
              strokeWidth={active ? 3.5 : 1.75}
              strokeDasharray={r.reviewStatus === 'reviewed' ? undefined : '5 4'}
              opacity={selected && !active ? 0.25 : 0.9}
              className="cursor-pointer transition-[opacity,stroke-width] duration-200"
              onClick={() => onSelect(r.id)}
            >
              <title>{t(`k.type.${r.type}`)}</title>
            </path>
          )
        })}
        {[...point.entries()].map(([id, p]) => (
          <circle key={id} cx={p.x} cy={p.y} r={2.5} className="fill-ink-muted" />
        ))}
      </svg>
      <figcaption className="mt-3 space-y-2 text-caption text-ink-muted">
        <p>{t('k.map.hint')}</p>
        <ul aria-label={t('k.map.legend')} className="flex flex-wrap gap-x-4 gap-y-1">
          {(['similar', 'complementary', 'different'] as const).map((type) => (
            <li key={type} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={cn('inline-block h-0.5 w-5 border-t-2 border-dashed')} style={{ borderColor: stroke[type] }} />
              {t(`k.type.${type}`)}
            </li>
          ))}
        </ul>
        <p>{t('k.map.dashed')}</p>
      </figcaption>
    </figure>
  )
}
