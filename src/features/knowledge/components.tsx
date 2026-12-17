import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ArrowLeftRight, BookOpenCheck, ChevronDown, GitCompareArrows, Lightbulb, LoaderCircle, Play, RotateCw, Sparkles, X } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { Button } from '@/components/ui/Button'
import { audioEngine } from '@/features/player/audioEngine'
import { formatClock } from '@/features/player/listeningMath'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'
import { paths } from '@/routes/paths'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import { knowledgeRepository } from '@/services/repositories/knowledgeRepository'
import { usePreferences } from '@/stores/preferencesStore'
import type { Discovery, KnowledgeConcept, KnowledgeIndex, KnowledgePassage, KnowledgeRelation, RelationType } from '@/types/knowledge'
import { cn } from '@/utils/cn'
import { lookup, type Suggestion } from './engine'
import { useKnowledgeIndex, useKnowledgeRevision } from './useKnowledge'

// ------------------------------------------------------------------ index gate
/** Renders children only once the offline index is loaded; shows honest loading / error states. */
export function WithKnowledgeIndex({ children }: { children: (index: KnowledgeIndex) => ReactNode }) {
  const t = useT()
  const state = useKnowledgeIndex()
  if (state.status === 'loading') {
    return (
      <p role="status" className="flex items-center gap-2 py-6 text-small text-ink-muted">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        {t('k.loading')}
      </p>
    )
  }
  if (state.status === 'error') {
    return (
      <StateView tone="error" icon={<RotateCw />} title={t('k.indexError')}
        action={<Button variant="secondary" onClick={state.retry}>{t('state.retry')}</Button>} />
    )
  }
  return <>{children(state.index)}</>
}

// ------------------------------------------------------------------ listening at an exact moment
export function useListenAt() {
  const navigate = useNavigate()
  return async (contentId: string, ms: number) => {
    const content = catalogRepository.getContent(contentId)
    if (!content?.audio) return
    await audioEngine.start(content, { startAtMs: ms })
    navigate(paths.app.player)
  }
}

// ------------------------------------------------------------------ verbatim quote with source + timing
export function QuoteBlock({ passage, startMs, endMs, text, label, compact }: {
  passage: KnowledgePassage
  startMs?: number
  endMs?: number
  /** Verbatim cue text; defaults to the passage text. */
  text?: string
  label?: ReactNode
  compact?: boolean
}) {
  const t = useT()
  const pick = useLocalized()
  const listenAt = useListenAt()
  const content = catalogRepository.getContent(passage.contentId)
  const from = startMs ?? passage.startMs
  const to = endMs ?? passage.endMs
  return (
    <figure className={cn('min-w-0 rounded-md border border-line bg-canvas', compact ? 'p-3' : 'p-4')}>
      {label ? <figcaption className="mb-1.5 text-caption font-medium text-accent-ink">{label}</figcaption> : null}
      <blockquote dir="rtl" lang="ar" className={cn('text-ink [overflow-wrap:anywhere]', compact ? 'line-clamp-4 text-body' : 'text-body-lg')}>
        «{text ?? passage.text}»
      </blockquote>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-ink-muted">
        <span className="font-medium text-ink">{content ? pick(content.title) : passage.contentId}</span>
        <bdi dir="ltr" className="tabular-nums">{formatClock(from)}–{formatClock(to)}</bdi>
        <span>{t('k.auto')}</span>
        {content?.audio ? (
          <button type="button" onClick={() => void listenAt(passage.contentId, from)}
            className="pressable ms-auto inline-flex min-h-9 items-center gap-1.5 rounded-sm px-2 text-small text-accent-ink hover:bg-elevated">
            <Play className="size-3.5" fill="currentColor" aria-hidden="true" />
            {t('k.playFrom')} <bdi>{formatClock(from)}</bdi>
          </button>
        ) : null}
      </div>
    </figure>
  )
}

/** The evidence sentence of a relation (falls back to the whole passage for older indexes). */
function EvidenceQuote({ passage, cueId }: { passage: KnowledgePassage; cueId?: string }) {
  const cue = cueId ? passage.cues.find((c) => c.id === cueId) : undefined
  return cue ? <QuoteBlock compact passage={passage} startMs={cue.startMs} endMs={cue.endMs} text={cue.text} /> : <QuoteBlock compact passage={passage} />
}

// ------------------------------------------------------------------ relation type badge
const typeIcon: Record<RelationType, typeof Lightbulb> = { similar: ArrowLeftRight, complementary: Lightbulb, different: GitCompareArrows }
const typeTone: Record<RelationType, string> = {
  similar: 'bg-accent-soft text-accent-ink',
  complementary: 'bg-success/12 text-success-ink',
  different: 'bg-warning/15 text-warning-ink',
}
export function RelationBadge({ type }: { type: RelationType }) {
  const t = useT()
  const Icon = typeIcon[type]
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-small font-medium', typeTone[type])}>
      <Icon className="size-4" aria-hidden="true" />
      {t(`k.type.${type}` as TranslationKey)}
    </span>
  )
}

export function ConceptChips({ concepts, label }: { concepts: readonly KnowledgeConcept[]; label: string }) {
  if (!concepts.length) return null
  return (
    <div className="min-w-0">
      <p className="text-caption text-ink-muted">{label}</p>
      <ul className="mt-1 flex flex-wrap gap-1.5">
        {concepts.map((c) => <li key={c.id} dir="rtl" className="rounded-full border border-line px-2.5 py-0.5 text-small text-ink">{c.label}</li>)}
      </ul>
    </div>
  )
}

// ------------------------------------------------------------------ the relation, explained
/**
 * Shows two linked ideas with their verbatim quotes, timings and sources, and why they are linked.
 * Opening the explanation records the relation as discovered (for the journey summary).
 */
export function RelationCard({ index, relation, via, defaultOpen = false, fromPassageId }: {
  index: KnowledgeIndex
  relation: KnowledgeRelation
  via: Discovery['via']
  defaultOpen?: boolean
  /** Show this end first (e.g. the passage the user is listening to). */
  fromPassageId?: string
}) {
  const t = useT()
  const pick = useLocalized()
  const [open, setOpen] = useState(defaultOpen)
  const l = lookup(index)
  const [firstId, secondId] = fromPassageId === relation.b ? [relation.b, relation.a] : [relation.a, relation.b]
  const first = l.passage.get(firstId)
  const second = l.passage.get(secondId)
  if (!first || !second) return null
  const shared = relation.sharedConceptIds.map((id) => l.concept.get(id)).filter((c): c is KnowledgeConcept => Boolean(c))
  const added = relation.addedConceptIds.map((id) => l.concept.get(id)).filter((c): c is KnowledgeConcept => Boolean(c))
  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next) void knowledgeRepository.recordDiscovery(relation.id, via).then(() => useKnowledgeRevision.getState().bump())
  }
  return (
    <article className="min-w-0 rounded-lg border border-line bg-surface p-4" data-relation={relation.type}>
      <div className="flex flex-wrap items-center gap-2">
        <RelationBadge type={relation.type} />
        <span className="text-caption text-ink-muted">{t('k.autoRelation')}</span>
      </div>
      <div className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
        <EvidenceQuote passage={first} cueId={first.id === relation.a ? relation.aCueId : relation.bCueId} />
        <EvidenceQuote passage={second} cueId={second.id === relation.a ? relation.aCueId : relation.bCueId} />
      </div>
      <button type="button" aria-expanded={open} onClick={toggle}
        className="pressable mt-3 inline-flex min-h-11 items-center gap-2 rounded-sm px-2 text-small font-medium text-accent-ink hover:bg-elevated">
        <BookOpenCheck className="size-4" aria-hidden="true" />
        {t('k.why')}
        <ChevronDown className={cn('size-4 transition-transform duration-200', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {open ? (
        <div className="mt-2 space-y-3 border-t border-line pt-3">
          <p className="text-body text-ink">{pick(relation.explanation)}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <ConceptChips concepts={shared} label={t('k.sharedConcepts')} />
            <ConceptChips concepts={added} label={t('k.addedConcepts')} />
          </div>
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-caption text-ink-muted">
            <div><dt className="inline">{t('k.similarity')}: </dt><dd className="inline tabular-nums">{relation.similarity.toFixed(2)}</dd></div>
            <div><dt className="inline">{t('k.entailment')}: </dt><dd className="inline tabular-nums">{relation.nli.entailment.toFixed(2)}</dd></div>
            <div><dt className="inline">{t('k.contradiction')}: </dt><dd className="inline tabular-nums">{relation.nli.contradiction.toFixed(2)}</dd></div>
          </dl>
          <p className="text-caption text-ink-muted"><span className="font-medium">{t('k.method')}:</span> {t('k.methodBody')}</p>
        </div>
      ) : null}
    </article>
  )
}

// ------------------------------------------------------------------ next idea (feature 8)
export function NextIdeaCard({ suggestion, onDismiss }: { suggestion: Suggestion; onDismiss: (id: string) => void }) {
  const t = useT()
  const pick = useLocalized()
  const listenAt = useListenAt()
  const locale = usePreferences((s) => s.locale)
  const fromContent = catalogRepository.getContent(suggestion.from.contentId)
  const toContent = catalogRepository.getContent(suggestion.to.contentId)
  const record = () => knowledgeRepository.recordDiscovery(suggestion.relation.id, 'suggestion').then(() => useKnowledgeRevision.getState().bump())
  return (
    <article className="min-w-0 rounded-lg border border-ai/30 bg-ai-soft/40 p-4">
      <div className="flex items-start gap-2">
        <Sparkles className="mt-0.5 size-5 shrink-0 text-ai-ink" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 className="text-h4 text-ink">{t('k.next.title')}</h3>
          <p className="mt-1 text-small text-ink-muted">
            {t(suggestion.fromSaved ? 'k.next.becauseSaved' : 'k.next.becauseHeard')}{' '}
            <span className="font-medium text-ink">{fromContent ? pick(fromContent.title) : ''}</span>{' '}
            <bdi className="tabular-nums">{formatClock(suggestion.from.startMs)}</bdi>{locale === 'ar' ? '، ' : ', '}
            {t('k.next.leadsTo')} <span className="font-medium text-ink">{toContent ? pick(toContent.title) : ''}</span>.
          </p>
        </div>
        <button type="button" onClick={() => onDismiss(suggestion.id)} aria-label={t('k.next.dismiss')} title={t('k.next.dismiss')}
          className="pressable inline-flex size-9 shrink-0 items-center justify-center rounded-sm text-ink-muted hover:bg-elevated hover:text-ink">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3"><RelationBadge type={suggestion.relation.type} /></div>
      <p className="mt-2 text-small text-ink">{pick(suggestion.relation.explanation)}</p>
      <div className="mt-3"><QuoteBlock compact passage={suggestion.to} /></div>
      {toContent?.audio ? (
        <Button className="mt-3" onClick={() => void record().then(() => listenAt(suggestion.to.contentId, suggestion.to.startMs))}>
          <Play aria-hidden="true" fill="currentColor" />
          {t('k.next.listen')}
        </Button>
      ) : null}
    </article>
  )
}
