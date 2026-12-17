import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Send, Sparkles, X } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { paths } from '@/routes/paths'
import { useLanguage } from '../connect/ProfileForm'
import { askMuftaraqAI, contextFor, NotConnectedError, type ChatMessage } from './muftaraqAI'

type Status = 'idle' | 'thinking' | 'notConnected' | 'failed'

/** The Muftaraq AI chat: helps find the next episode idea. The model itself is wired in muftaraqAI.ts. */
export function MuftaraqAIChat({ workspace, open, onClose }: { workspace: string; open: boolean; onClose: () => void }) {
  const { t, locale } = useLanguage()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState<Status>('idle')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])
  useEffect(() => {
    listRef.current?.scrollTo?.({ top: listRef.current.scrollHeight })
  }, [messages, status])

  const starters = [
    t('What do my listeners ask for most?', 'وش أكثر شي يطلبه مستمعيني؟'),
    t('Suggest an episode idea for me', 'اقترح لي فكرة حلقة'),
    t('What topic have I not covered enough?', 'وش الموضوع اللي ما غطّيته كفاية؟'),
  ]

  async function send(text: string) {
    const question = text.trim()
    if (!question || status === 'thinking') return
    const next: ChatMessage[] = [...messages, { role: 'user', text: question }]
    setMessages(next)
    setDraft('')
    setStatus('thinking')
    try {
      const reply = await askMuftaraqAI({ workspace, locale, messages: next, context: contextFor(workspace, locale) })
      setMessages([...next, { role: 'assistant', text: reply }])
      setStatus('idle')
    } catch (error) {
      setStatus(error instanceof NotConnectedError ? 'notConnected' : 'failed')
    }
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void send(draft)
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="muftaraq-ai-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="m-auto h-[min(88vh,46rem)] w-[min(94vw,40rem)] rounded-lg border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-scrim"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-start gap-3 border-b border-line p-4">
          <span aria-hidden="true" className="brand-path grid size-10 shrink-0 place-items-center rounded-full text-white">
            <Sparkles className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="muftaraq-ai-title" className="text-h4 font-semibold">{t('Muftaraq AI', 'مُفترق AI')}</h2>
            <p className="text-small text-ink-muted">{t('Helps you find your next episode, from what your listeners ask for.', 'يساعدك تلقين حلقتك الجاية، من اللي يطلبه مستمعينك.')}</p>
          </div>
          <Button variant="ghost" size="sm" aria-label={t('Close', 'إغلاق')} onClick={onClose}>
            <X aria-hidden="true" />
          </Button>
        </header>

        <div ref={listRef} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
          <p className="max-w-[85%] rounded-md bg-elevated p-3 text-small">
            {t('Hi! Tell me what interests you, and I will suggest episode ideas based on your listeners’ requests.', 'أهلًا! قولي لي وش يهمك، وأقترح عليك أفكار حلقات مبنية على طلبات مستمعينك.')}
          </p>
          {messages.length === 0 && (
            <div className="flex flex-wrap gap-2">
              {starters.map((s) => (
                <button key={s} type="button" onClick={() => void send(s)} className="pressable rounded-full border border-line bg-surface px-3 py-1.5 text-small hover:border-line-strong">
                  {s}
                </button>
              ))}
            </div>
          )}
          {messages.map((m, i) => (
            <p key={i} className={'max-w-[85%] whitespace-pre-line rounded-md p-3 text-small ' + (m.role === 'user' ? 'ms-auto bg-accent-soft' : 'bg-elevated')}>
              {m.text}
            </p>
          ))}
          {status === 'thinking' && <p role="status" className="text-small text-ink-muted">{t('Thinking…', 'يفكّر…')}</p>}
          {status === 'notConnected' && (
            <p role="status" className="rounded-md border border-dashed border-line-strong p-3 text-small text-ink-muted">
              {t('Muftaraq AI is not connected yet. It will answer here once it is.', 'مُفترق AI ما انربط للحين، وبيرد عليك هنا أول ما ينربط.')}
            </p>
          )}
          {status === 'failed' && (
            <p role="alert" className="rounded-md border border-error/30 bg-error/10 p-3 text-small text-error-ink">
              {t('Something went wrong. Try again.', 'صار خطأ. جرّبي مرة ثانية.')}
            </p>
          )}
        </div>

        <form onSubmit={submit} className="grid gap-2 border-t border-line p-4">
          <div className="flex items-end gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void send(draft)
                }
              }}
              rows={2}
              maxLength={2000}
              aria-label={t('Your message', 'رسالتك')}
              placeholder={t('e.g. an episode about sport and mental health', 'مثلًا: حلقة عن الرياضة والصحة النفسية')}
              className="min-h-11 flex-1 resize-none rounded-sm border border-line bg-canvas px-3 py-2 text-body"
            />
            <Button type="submit" aria-label={t('Send', 'أرسل')} disabled={!draft.trim() || status === 'thinking'}>
              <Send aria-hidden="true" className="rtl:-scale-x-100" />
            </Button>
          </div>
          <p className="flex flex-wrap items-center justify-between gap-2 text-caption text-ink-muted">
            <span>{t('Suggestions are a starting point. Review them before you rely on them.', 'الاقتراحات بداية، راجعيها قبل ما تعتمدين عليها.')}</span>
            <ButtonLink size="sm" variant="ghost" to={paths.studio.section(workspace, 'research') + '?topic=new'}>
              {t('Search the sources yourself', 'ابحثي في المصادر بنفسك')}
            </ButtonLink>
          </p>
        </form>
      </div>
    </dialog>
  )
}
