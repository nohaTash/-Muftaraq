import { useEffect, useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'
import { knowledgeRepository } from '@/services/repositories/knowledgeRepository'
import { useKnowledgeRevision } from '@/stores/knowledgeRevision'
import type { LibraryLabel, LibraryLabelKind, SavedItem } from '@/types/knowledge'

const inputStyle = 'min-h-11 min-w-0 w-full rounded-md border border-line-strong bg-canvas px-3 text-ink'
const kinds = ['collection', 'tag'] as const

export function useLibraryLabels() {
  const revision = useKnowledgeRevision((state) => state.revision)
  const [labels, setLabels] = useState<LibraryLabel[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void knowledgeRepository.listLibraryLabels().then((items) => {
      if (active) { setLabels(items); setStatus('ready') }
    }, () => { if (active) setStatus('error') })
    return () => { active = false }
  }, [revision, attempt])
  return { labels, status, retry: () => setAttempt((n) => n + 1) }
}

export function LibraryOrganization({ data }: { data: ReturnType<typeof useLibraryLabels> }) {
  const t = useT()
  return (
    <details className="rounded-lg border border-line bg-surface px-3 sm:px-4">
      <summary className="min-h-11 cursor-pointer py-3 font-medium text-ink">{t('k.organize.title')}</summary>
      {data.status === 'loading' ? <p className="pb-3" role="status">{t('state.loading')}</p> : null}
      {data.status === 'error' ? <div className="flex flex-wrap items-center gap-2 pb-3 text-small text-error-ink">
        <span role="status">{t('k.organize.readError')}</span><Button type="button" variant="secondary" onClick={data.retry}>{t('state.retry')}</Button>
      </div> : null}
      {data.status === 'ready' ? <div className="grid min-w-0 gap-4 border-t border-line py-4 lg:grid-cols-2">
        {kinds.map((kind) => <LabelManager key={kind} kind={kind} labels={data.labels.filter((label) => label.kind === kind)} />)}
      </div> : null}
    </details>
  )
}

function LabelManager({ kind, labels }: { kind: LibraryLabelKind; labels: readonly LibraryLabel[] }) {
  const t = useT()
  const id = useId()
  const [name, setName] = useState('')
  const [draft, setDraft] = useState('')
  const [action, setAction] = useState<{ type: 'rename' | 'delete'; id: string }>()
  const [feedback, setFeedback] = useState<TranslationKey>()
  const [busy, setBusy] = useState(false)

  async function commit(work: () => Promise<'saved' | 'missing' | 'invalid' | 'duplicate'>, onSuccess: () => void) {
    setBusy(true)
    setFeedback(undefined)
    try {
      const result = await work()
      if (result === 'saved') { onSuccess(); setFeedback('k.organize.saved') }
      else setFeedback(result === 'duplicate' ? 'k.organize.duplicate' : result === 'invalid' ? 'k.organize.invalid' : 'k.mine.writeError')
    } catch { setFeedback('k.mine.writeError') } finally { setBusy(false) }
  }

  const create = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim() && !busy) void commit(() => knowledgeRepository.createLibraryLabel(kind, name), () => setName(''))
  }
  const cancel = () => { setAction(undefined); setFeedback(undefined) }

  return <section aria-labelledby={id} className="min-w-0 space-y-3">
    <h3 id={id} className="text-h4">{t(`k.organize.${kind}.plural`)}</h3>
    <form className="flex flex-wrap items-end gap-2" onSubmit={create}>
      <label className="min-w-0 grow space-y-1 text-small"><span>{t(`k.organize.${kind}.name`)}</span>
        <input className={inputStyle} dir="auto" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} disabled={busy} />
      </label>
      <Button type="submit" disabled={busy || !name.trim()}>{t(`k.organize.${kind}.create`)}</Button>
    </form>
    {!labels.length ? <p className="text-small text-ink-muted">{t(`k.organize.${kind}.empty`)}</p> : null}
    <ul className="divide-y divide-line rounded-md border border-line empty:hidden">
      {labels.map((label) => <li key={label.id} className="min-w-0 px-3 py-2" data-library-label={label.id}>
        {action?.id === label.id && action.type === 'rename' ? <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault()
          if (draft.trim() && !busy) void commit(() => knowledgeRepository.renameLibraryLabel(label.id, draft), () => setAction(undefined))
        }}>
          <label className="min-w-0 grow space-y-1 text-small"><span>{t(`k.organize.${kind}.rename`)}</span>
            <input autoFocus className={inputStyle} dir="auto" maxLength={60} value={draft} onChange={(event) => setDraft(event.target.value)} disabled={busy} />
          </label>
          <Button type="submit" size="sm" disabled={busy || !draft.trim()}>{t('k.organize.saveName')}</Button>
          <Button type="button" size="sm" variant="ghost" onClick={cancel} disabled={busy}>{t('k.save.cancel')}</Button>
        </form> : action?.id === label.id ? <div className="space-y-2">
          <p className="text-small [overflow-wrap:anywhere]" dir="auto">{t('k.organize.confirmDelete').replace('{name}', label.name)}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void commit(async () =>
              await knowledgeRepository.deleteLibraryLabel(label.id) ? 'saved' : 'missing', () => setAction(undefined))}>{t('k.organize.confirm')}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={cancel} disabled={busy}>{t('k.save.cancel')}</Button>
          </div>
        </div> : <div className="flex flex-wrap items-center justify-between gap-x-2">
          <bdi className="min-w-0 text-small [overflow-wrap:anywhere]">{label.name}</bdi>
          <div className="flex flex-wrap items-center gap-1">
            <Button type="button" size="sm" variant="ghost" disabled={busy} aria-label={`${t(`k.organize.${kind}.rename`)} · ${label.name}`}
              onClick={() => { setFeedback(undefined); setDraft(label.name); setAction({ type: 'rename', id: label.id }) }}>{t('k.organize.rename')}</Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} aria-label={`${t(`k.organize.${kind}.delete`)} · ${label.name}`}
              onClick={() => { setFeedback(undefined); setAction({ type: 'delete', id: label.id }) }}>{t('k.organize.delete')}</Button>
          </div>
        </div>}
      </li>)}
    </ul>
    {feedback ? <p role="status" className={feedback === 'k.organize.saved' ? 'text-small text-ink-muted' : 'text-small text-error-ink'}>{t(feedback)}</p> : null}
  </section>
}

export function LibraryAssignments({ item, labels }: { item: SavedItem; labels: readonly LibraryLabel[] }) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<TranslationKey>()
  const hasLabel = (label: LibraryLabel) => (label.kind === 'collection' ? item.collectionIds : item.tagIds)?.includes(label.id) ?? false

  async function assign(label: LibraryLabel, checked: boolean) {
    setBusy(true)
    setFeedback(undefined)
    try {
      setFeedback(await knowledgeRepository.setLibraryMembership(item.id, label.id, checked) ? 'k.organize.saved' : 'k.mine.writeError')
    } catch { setFeedback('k.mine.writeError') } finally { setBusy(false) }
  }

  if (!labels.length) return null
  return <div className="mt-3 min-w-0">
    {kinds.map((kind) => {
      const assigned = labels.filter((label) => label.kind === kind && hasLabel(label))
      return assigned.length ? <ul key={kind} aria-label={t(`k.organize.${kind}.plural`)} className="my-1 flex flex-wrap gap-1">
        {assigned.map((label) => <li key={label.id} className="min-w-0 rounded border border-line bg-elevated px-2 py-1 text-caption [overflow-wrap:anywhere]">
          {t(`k.organize.${kind}.one`)} · <bdi>{label.name}</bdi>
        </li>)}
      </ul> : null
    })}
    <details className="rounded-md border border-line px-3">
      <summary className="min-h-11 cursor-pointer py-2 text-small font-medium text-accent-ink">{t('k.organize.assign')}</summary>
      <div className="grid gap-3 border-t border-line py-2 sm:grid-cols-2">
        {kinds.map((kind) => {
          const choices = labels.filter((label) => label.kind === kind)
          return choices.length ? <fieldset key={kind} className="min-w-0" disabled={busy}>
            <legend className="text-small font-medium">{t(`k.organize.${kind}.plural`)}</legend>
            {choices.map((label) => <label key={label.id} className="flex min-h-11 min-w-0 items-center gap-2 text-small">
              <input type="checkbox" checked={hasLabel(label)} onChange={(event) => void assign(label, event.target.checked)} />
              <bdi className="min-w-0 [overflow-wrap:anywhere]">{label.name}</bdi>
            </label>)}
          </fieldset> : null
        })}
      </div>
      {feedback ? <p role="status" className={feedback === 'k.organize.saved' ? 'pb-2 text-small text-ink-muted' : 'pb-2 text-small text-error-ink'}>{t(feedback)}</p> : null}
    </details>
  </div>
}
