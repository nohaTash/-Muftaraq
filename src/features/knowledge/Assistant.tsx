import { useId, useState, type ReactNode } from 'react'
import { MessageSquareQuote, SearchX } from 'lucide-react'
import { StateView } from '@/components/feedback/StateView'
import { Button } from '@/components/ui/Button'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { catalogRepository } from '@/services/repositories/catalogRepository'
import type { KnowledgeIndex } from '@/types/knowledge'
import { QuoteBlock, RelationCard, WithKnowledgeIndex } from './components'
import { answer, type Answer } from './engine'

/**
 * Muftaraq assistant (APP-06) — retrieval over every indexed transcript.
 * It answers only with what was said: verbatim quotes, exact timings, sources, and the measured
 * relations between them. It never writes an answer of its own and says so when nothing matches.
 */
export function Assistant({ initialQuestion = '', context }: { initialQuestion?: string; context?: ReactNode }) {
  return <WithKnowledgeIndex>{(index) => <AssistantBody index={index} initialQuestion={initialQuestion} context={context} />}</WithKnowledgeIndex>
}

function AssistantBody({ index, initialQuestion, context }: { index: KnowledgeIndex; initialQuestion: string; context?: ReactNode }) {
  const t = useT()
  const id = useId()
  const [question, setQuestion] = useState(initialQuestion)
  const [result, setResult] = useState<Answer | null>(null)

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section aria-labelledby={`${id}-title`} className="max-w-3xl rounded-lg border border-line bg-surface p-4 sm:p-5">
        <h2 id={`${id}-title`} className="flex items-center gap-2 text-h3 text-ink">
          <MessageSquareQuote className="size-5 text-ai-ink" aria-hidden="true" />{t('k.ai.title')}
        </h2>
        <p className="mt-1 text-small text-ink-muted">{t('k.ai.hint')}</p>
        {context}
        <form className="mt-3" onSubmit={(e) => { e.preventDefault(); setResult(answer(index, question)) }}>
          <label htmlFor={`${id}-q`} className="block text-small font-medium text-ink">{t(initialQuestion ? 'ai.draft.label' : 'k.ai.label')}</label>
          <textarea id={`${id}-q`} dir="auto" rows={3} maxLength={600} value={question} onChange={(e) => setQuestion(e.target.value)}
            className="mt-1 w-full resize-y rounded-sm border border-line-strong bg-canvas p-3 text-body-lg text-ink" />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={!question.trim()}>{t('k.ai.submit')}</Button>
            <span className="text-caption text-ink-muted">{t('k.ai.mode')} · <bdi className="tabular-nums">{index.episodes.length}</bdi> {t('k.explore.indexed')}</span>
          </div>
        </form>
      </section>
      <div aria-live="polite">{result ? <AnswerView index={index} result={result} onAsk={(q) => { setQuestion(q); setResult(answer(index, q)) }} /> : null}</div>
    </div>
  )
}

function AnswerView({ index, result, onAsk }: { index: KnowledgeIndex; result: Answer; onAsk: (q: string) => void }) {
  const t = useT()
  const pick = useLocalized()
  if (result.status === 'empty-question') return <p className="text-small text-ink-muted">{t('k.ai.empty')}</p>
  if (result.status === 'no-evidence') {
    return <StateView icon={<SearchX />} title={t('k.ai.noEvidence.title')} body={t('k.ai.noEvidence.body')} className="items-start text-start" />
  }
  return (
    <div className="flex min-w-0 flex-col gap-6" data-testid="assistant-answer">
      <p className="text-body text-ink">
        {t('k.ai.found')} <bdi className="tabular-nums">{result.groups.length}</bdi> {t('k.ai.of')} <bdi className="tabular-nums">{result.searchedEpisodes}</bdi> {t('k.explore.episodes')}.
      </p>
      {result.groups.map((g) => {
        const content = catalogRepository.getContent(g.contentId)
        return (
          <section key={g.contentId} aria-label={content ? pick(content.title) : g.contentId} className="min-w-0">
            <h3 className="text-h4 text-ink">{content ? pick(content.title) : g.contentId}</h3>
            <ul className="mt-2 space-y-3">
              {g.hits.map((h) => (
                <li key={h.passage.id}>
                  <QuoteBlock passage={h.passage} showIdentity reviewStatus={index.episodes.find((episode) =>
                    episode.contentId === h.passage.contentId && episode.versionId === h.passage.versionId)?.transcriptStatus}
                    startMs={h.matchedCues[0].startMs} endMs={h.matchedCues.at(-1)!.endMs}
                    text={h.matchedCues.map((c) => c.text).join(' … ')} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {result.comparisons.length ? (
        <section className="min-w-0">
          <h3 className="text-h4 text-ink">{t('k.ai.compare')}</h3>
          <ul className="mt-2 space-y-4">
            {result.comparisons.map((c) => <li key={c.relation.id}><RelationCard index={index} relation={c.relation} via="assistant" fromPassageId={c.from.id} /></li>)}
          </ul>
        </section>
      ) : null}
      {result.relatedConcepts.length ? (
        <section className="min-w-0">
          <h3 className="text-h4 text-ink">{t('k.ai.related')}</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {result.relatedConcepts.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => onAsk(c.label)} dir="rtl"
                  className="pressable inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-3 text-small text-ink hover:border-line-strong">
                  {c.label}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
