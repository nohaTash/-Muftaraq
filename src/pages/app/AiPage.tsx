import { Link, useSearchParams } from 'react-router'
import { ScreenScaffold } from '@/components/layout/ScreenScaffold'
import { getDraftContent } from '@/features/content-details/detailsData'
import { useLocalized } from '@/hooks/useLocalized'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'

export default function AiPage() {
  const t = useT()
  const pick = useLocalized()
  const [parameters] = useSearchParams()
  const draft = parameters.get('draft')?.trim().slice(0, 600)
  const contentId = parameters.get('content')
  const content = getDraftContent(contentId, parameters.get('version'))
  return (
    <ScreenScaffold screenId="APP-06">
      {draft ? (
        <section className="max-w-2xl rounded-md border border-line bg-surface p-5">
          {content ? (
            <p className="mb-3 text-small text-ink-muted">{t('details.ai.context')} <Link to={paths.app.content(content.id)} className="text-accent-ink underline">{pick(content.title)}</Link></p>
          ) : contentId ? <p className="mb-3 text-small text-ink-muted">{t('details.ai.contextUnavailable')}</p> : null}
          <label htmlFor="ai-draft" className="block text-h4 text-ink">{t('ai.draft.label')}</label>
          <textarea key={`${content?.versionId ?? ''}:${draft}`} id="ai-draft" dir="auto" aria-describedby="ai-draft-status" defaultValue={draft} rows={3} maxLength={600} className="mt-2 w-full resize-y rounded-sm border border-line-strong bg-canvas p-3 text-body-lg text-ink" />
          <p id="ai-draft-status" className="mt-2 text-small text-ink-muted">{t('ai.draft.status')}</p>
        </section>
      ) : null}
    </ScreenScaffold>
  )
}
