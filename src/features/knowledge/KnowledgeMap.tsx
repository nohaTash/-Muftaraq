import { useState } from 'react'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { KnowledgeIndex, KnowledgeRelation, RelationType } from '@/types/knowledge'
import { cn } from '@/utils/cn'
import { lookup } from './engine'
import { formatClock } from '@/features/player/listeningMath'
import type { MapEvidence } from './personalMap'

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

function labelLines(title: string) {
  const lines: string[] = []
  let line = ''
  for (const word of title.split(/\s+/u)) {
    if (line && Array.from(`${line} ${word}`).length > 13) { lines.push(line); line = '' }
    line = line ? `${line} ${word}` : word
  }
  if (line) lines.push(line)
  const visible = lines.slice(0, 3).map((part) => Array.from(part).length > 14 ? `${Array.from(part).slice(0, 13).join('')}…` : part)
  if (lines.length > visible.length && !visible[2].endsWith('…')) visible[2] += '…'
  return visible
}

export function KnowledgeMap({ index, relations, selected, onSelect, visibleIds, evidence, selectedPassage, onPassageSelect }: {
  index: KnowledgeIndex
  relations: readonly KnowledgeRelation[]
  selected: string | null
  onSelect: (id: string) => void
  visibleIds: ReadonlySet<string>
  evidence?: ReadonlyMap<string, Set<MapEvidence>>
  selectedPassage: string | null
  onPassageSelect: (id: string) => void
}) {
  const t = useT()
  const pick = useLocalized()
  const [tabStop, setTabStop] = useState<string>()
  const l = lookup(index)
  const episodes = index.episodes.filter((e) => l.byContent.get(e.contentId)?.some((p) => p.versionId === e.versionId && visibleIds.has(p.id)))
  const gap = 0.12
  const span = (Math.PI * 2) / Math.max(episodes.length, 1)
  const point = new Map<string, { x: number; y: number }>()
  const arcs = episodes.map((e, i) => {
    const start = i * span + gap / 2 - Math.PI / 2
    const end = (i + 1) * span - gap / 2 - Math.PI / 2
    const passages = l.byContent.get(e.contentId)?.filter((p) => p.versionId === e.versionId) ?? []
    passages.forEach((p, k) => {
      if (!visibleIds.has(p.id)) return
      const a = start + ((end - start) * (k + 0.5)) / passages.length
      point.set(p.id, { x: C + R * Math.cos(a), y: C + R * Math.sin(a) })
    })
    const mid = (start + end) / 2
    const large = end - start > Math.PI ? 1 : 0
    const p0 = { x: C + R * Math.cos(start), y: C + R * Math.sin(start) }
    const p1 = { x: C + R * Math.cos(end), y: C + R * Math.sin(end) }
    const content = catalogRepository.getContent(e.contentId)
    return {
      e,
      d: `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A${R} ${R} 0 ${large} 1 ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`,
      label: { x: C + (R + 22) * Math.cos(mid), y: C + (R + 22) * Math.sin(mid) },
      title: content?.versionId === e.versionId ? content.title : undefined,
    }
  })
  const edges = relations.filter((relation) => point.has(relation.a) && point.has(relation.b))
  const edgeTabStop = edges.find((edge) => edge.id === (tabStop ?? selected))?.id ?? edges[0]?.id
  const passageLabel = (id: string) => {
    const passage = l.passage.get(id)!
    const content = catalogRepository.getContent(passage.contentId)
    return `${content?.versionId === passage.versionId ? pick(content.title) : passage.contentId} · ${formatClock(passage.startMs)}`
  }

  return (
    <figure className="min-w-0">
      <svg viewBox={`-45 -22 ${SIZE + 90} ${SIZE + 44}`} className="mx-auto block w-full max-w-md" role="group" aria-label={t('k.map.title')}>
        {arcs.map((a) => (
          <g key={a.e.contentId}>
            <path d={a.d} fill="none" stroke="var(--mf-line-strong)" strokeWidth="6" strokeLinecap="round" />
            <text x={a.label.x} y={a.label.y} textAnchor="middle" dominantBaseline="middle" className="fill-ink text-[12px]">
              <title>{a.title ? pick(a.title) : a.e.contentId}</title>
              {labelLines(a.title ? pick(a.title) : a.e.contentId).map((line, row, lines) => (
                <tspan key={row} x={a.label.x} dy={row === 0 ? -6 * (lines.length - 1) : 12}>{line.trim()}</tspan>
              ))}
            </text>
          </g>
        ))}
        {edges.map((r, index) => {
          const p = point.get(r.a)!
          const q = point.get(r.b)!
          const active = selected === r.id
          return (
            <path
              key={r.id}
              d={`M${p.x.toFixed(1)} ${p.y.toFixed(1)} Q${C} ${C} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`}
              fill="none"
              stroke={stroke[r.type]}
              strokeWidth={active ? 4.5 : 2}
              strokeDasharray={r.reviewStatus === 'reviewed' ? undefined : '5 4'}
              opacity={selected && !active ? 0.25 : 0.9}
              className="cursor-pointer transition-[opacity,stroke-width] duration-200 focus-visible:stroke-ink focus-visible:stroke-[4px] focus-visible:opacity-100"
              role="button"
              tabIndex={r.id === edgeTabStop ? 0 : -1}
              data-map-edge={index}
              aria-label={`${t(`k.type.${r.type}`)} · ${passageLabel(r.a)} · ${passageLabel(r.b)}`}
              aria-pressed={active}
              onFocus={() => setTabStop(r.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(r.id); return }
                const direction = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1
                const next = event.key === 'Home' ? 0 : event.key === 'End' ? edges.length - 1 :
                  event.key === 'ArrowRight' ? index + direction : event.key === 'ArrowLeft' ? index - direction : undefined
                if (next === undefined) return
                event.preventDefault()
                const target = (next + edges.length) % edges.length
                event.currentTarget.ownerSVGElement?.querySelector<SVGPathElement>(`[data-map-edge="${target}"]`)?.focus()
              }}
              onClick={() => onSelect(r.id)}
            >
              <title>{t(`k.type.${r.type}`)}</title>
            </path>
          )
        })}
        {[...point.entries()].toSorted(([a], [b]) => Number(a === selectedPassage) - Number(b === selectedPassage)).map(([id, p]) => {
          const flags = evidence?.get(id)
          return <g key={id} className="cursor-pointer" onClick={() => onPassageSelect(id)} aria-hidden="true">
            <circle cx={p.x} cy={p.y} r={8} fill="transparent" />
            <circle cx={p.x} cy={p.y} r={flags?.has('heard') ? 4 : 2.5} className="fill-ink-muted" />
            {flags?.size || id === selectedPassage ? <circle cx={p.x} cy={p.y} r={id === selectedPassage ? 8 : 6} fill="none"
              stroke={id === selectedPassage ? 'var(--mf-accent)' : 'currentColor'} strokeWidth={id === selectedPassage ? 3 : 1}
              strokeDasharray={flags?.has('suggested') ? '2 2' : undefined} /> : null}
            {flags?.has('saved') ? <rect x={p.x - 2} y={p.y - 2} width={4} height={4} className="fill-accent" /> : null}
            {flags?.has('opened') ? <path d={`M${p.x - 3} ${p.y}h6`} stroke="currentColor" /> : null}
            {flags?.has('deferred') ? <path d={`M${p.x} ${p.y - 7}l3 -4h-6z`} className="fill-ink-muted" /> : null}
          </g>
        })}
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
