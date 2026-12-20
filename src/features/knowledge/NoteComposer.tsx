import { useId, useState } from 'react'
import { Link } from 'react-router'
import { NotebookPen } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { CollapsiblePanel } from '@/components/ui/CollapsiblePanel'
import { formatClock } from '@/features/player/listeningMath'
import { usePlayer } from '@/features/player/playerStore'
import { useT } from '@/hooks/useT'
import type { TranslationKey } from '@/locales/types'
import { paths } from '@/routes/paths'
import type { Content } from '@/types/media'
import { audioEngine } from '@/features/player/audioEngine'
import { saveNoteAtMoment } from './saveActions'
import { useKnowledgeIndex } from './useKnowledge'

/** "Write a note" under the video / cover — saved to My Knowledge at the current moment, without pausing. */
export function NoteComposer({ content, branchMedia = false }: { content: Content; branchMedia?: boolean }) {
  const t = useT()
  const id = useId()
  const indexState = useKnowledgeIndex()
  const positionMs = usePlayer((s) => branchMedia ? s.positionMs : s.originalMs)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ key: TranslationKey; ok: boolean } | null>(null)

  const save = async () => {
    setBusy(true)
    try {
      const at = usePlayer.getState()
      const result = await saveNoteAtMoment(indexState.status === 'ready' ? indexState.index : undefined,
        { contentId: content.id, versionId: content.versionId, mediaId: content.audio?.id, originalMs: audioEngine.activeMediaPositionMs, sessionId: at.sessionId }, text)
      setMessage({ key: result.status === 'saved' ? 'k.saved.idea' : 'k.saved.duplicate', ok: true })
      if (result.status === 'saved') setText('')
    } catch {
      setMessage({ key: 'k.saved.error', ok: false })
    } finally {
      setBusy(false)
    }
  }

  return (
    <CollapsiblePanel storageKey="note" icon={<NotebookPen aria-hidden="true" />} title={t('k.note.title')}>
      <form className="p-3 sm:p-4" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void save() }}>
        <label htmlFor={`${id}-text`} className="text-small text-ink-muted">
          {t('k.note.at')} <bdi dir="ltr" className="tabular-nums font-medium text-ink">{formatClock(positionMs)}</bdi>
        </label>
        <textarea id={`${id}-text`} dir="auto" rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={t('k.note.placeholder')}
          className="mt-1 w-full resize-y rounded-sm border border-line-strong bg-canvas p-2.5 text-body text-ink" />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button size="sm" type="submit" disabled={!text.trim() || busy}>{t('k.note.save')}</Button>
          <p role="status" aria-live="polite" className={message ? `text-small ${message.ok ? 'text-success-ink' : 'text-error-ink'}` : 'sr-only'}>
            {message ? t(message.key) : ''}
            {message?.ok ? <> · <Link to={paths.app.knowledgeTab('library')} className="underline">{t('k.openKnowledge')}</Link></> : null}
          </p>
        </div>
      </form>
    </CollapsiblePanel>
  )
}
