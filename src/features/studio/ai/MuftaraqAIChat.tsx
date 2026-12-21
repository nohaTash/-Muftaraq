import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Minus, Plus, X } from 'lucide-react'
import Markdown from 'react-markdown'
import { Link } from 'react-router'
import { paths } from '@/routes/paths'
import { useLanguage } from '../connect/ProfileForm'
import { askMuftaraqAI, contextFor, NotConnectedError, type ChatMessage, type Source } from './muftaraqAI'
import './assistant.css'

function Sources({ items, label }: { items: Source[]; label: string }) {
  const unique = new Map(items.map(s => [s.source_ref || s.title, s]))
  return <details className="mf-sources" open>
    <summary>{label} · {unique.size}</summary>
    {[...unique].map(([id, s]) => {
      const citation = [s.title, s.authors?.slice(0, 2).join(', '), s.year].filter(Boolean).join(' · ')
      return <p dir="auto" key={id}>{/^https?:\/\//i.test(s.source_ref)
        ? <a href={s.source_ref} target="_blank" rel="noopener noreferrer">{citation || id}</a>
        : citation}</p>
    })}
  </details>
}

export function MuftaraqAIChat({ workspace }: { workspace: string }) {
  const { t, locale } = useLanguage()
  const title = t('Muftaraq AI', 'مُفترق AI')
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).get('ai') === 'open')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const session = useRef('')
  const pending = useRef<AbortController | null>(null)
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const questions = [
    t('What is my audience interested in?', 'وش المواضيع اللي يهتم فيها جمهوري؟'),
    t('Suggest an episode idea for me', 'اقترح لي فكرة حلقة جديدة عن علم النفس.'),
    t('Recommend a specialist in childhood anxiety.', 'رشّح لي ضيف متخصص في قلق الأطفال.'),
    t('Have we covered burnout before?', 'هل سبق تناول الاحتراق الوظيفي في الحلقات؟'),
  ]
  useEffect(() => () => pending.current?.abort(), [])
  useEffect(() => { if (open) input.current?.focus() }, [open])
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [busy, open, error, messages])

  function hide() {
    setOpen(false)
    requestAnimationFrame(() => launcher.current?.focus())
  }
  function reset() {
    pending.current?.abort()
    pending.current = null
    session.current = ''
    setMessages([])
    setError('')
    setBusy(false)
    setDraft('')
    input.current?.focus()
  }
  async function submit(value: string) {
    const text = value.trim()
    if (!text || pending.current) return
    const controller = new AbortController()
    pending.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 300000)
    const question = { role: 'user' as const, text }
    setMessages(prev => error && prev.at(-1)?.text === text ? prev : [...prev, question])
    setDraft('')
    setBusy(true)
    setError('')
    try {
      session.current ||= crypto.randomUUID()
      const reply = await askMuftaraqAI({ workspace, locale, sessionId: session.current,
        messages: [question], context: contextFor(workspace, locale) }, controller.signal)
      if (pending.current === controller) setMessages(prev => [...prev, { ...reply, role: 'assistant' }])
    } catch (e) {
      if (pending.current !== controller) return
      setError(e instanceof NotConnectedError ? t('Assistant not connected yet.', 'تعذّر الاتصال بخادم المساعد.')
        : e instanceof Error && e.message === '429' ? t('Busy. Retry shortly.', 'الخدمة مشغولة، حاولي بعد قليل.')
        : controller.signal.aborted || (e instanceof Error && e.message === '504')
          ? t('Request timed out.', 'انتهت مهلة الطلب، حاولي مجددًا.')
          : t('Could not get a reply. Please retry.', 'تعذّر الحصول على إجابة. أعيدي المحاولة.'))
    } finally {
      clearTimeout(timeout)
      if (pending.current === controller) {
        pending.current = null
        setBusy(false)
      }
    }
  }
  if (!open) return <button ref={launcher} type="button" className="mf-launch bg-surface text-ink border-line"
    onClick={() => setOpen(true)}><span className="mf-orb" />{title}</button>
  return <aside role="dialog" aria-label={title} dir={locale === 'ar' ? 'rtl' : 'ltr'}
    className="mf-chat bg-surface text-ink border-line" onKeyDown={e => { if (e.key === 'Escape') hide() }}>
    <header className="flex items-center gap-2 border-b border-line p-3">
      <span className="mf-orb" /><strong className="flex-1">{title}</strong>
      <button aria-label={t('New conversation','محادثة جديدة')} onClick={reset}><Plus /></button>
      <button aria-label={t('Minimize','تصغير')} onClick={hide}><Minus /></button>
      <button aria-label={t('Close','إغلاق')} onClick={() => { reset(); hide() }}><X /></button>
    </header>
    <div ref={log} className="mf-thread" role="log">
      {!messages.length && <div className="mf-intro">
        <span className="mf-orb" />
        <h2>{t('Hello, I’m Muftaraq.', 'أهلًا، أنا مُفترق.')}</h2>
        <p className="text-ink-muted">{t('How can I help you today?', 'مساعدك الذكي، كيف أقدر أساعدك اليوم؟')}</p>
        <div className="grid grid-cols-2 gap-2 mt-7">
          {questions.map(q => <button key={q} onClick={() => void submit(q)}>{q}</button>)}
        </div>
      </div>}
      {messages.map((m, i) => m.role === 'user'
        ? <p key={i} className="mf-question" dir="auto">{m.text}</p>
        : <article key={i} dir="auto">
          {m.status === 'partial' && <small className="text-ink-muted">{t('Partial answer', 'إجابة جزئية')}</small>}
          <Markdown skipHtml components={{
            img: () => null,
            a: ({ href, children }) => href && /^https?:\/\//i.test(href)
              ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <>{children}</>,
          }}>{m.text}</Markdown>
          {!!m.sources?.length && <Sources items={m.sources} label={t('Sources','المصادر')} />}
        </article>)}
      {busy && <p role="status" className="flex items-center gap-3"><span className="mf-orb" />{t('Thinking…','لحظة، أفكّر…')}</p>}
       {error && <p role="alert">{error}{' '}
        <button className="underline" onClick={() => void submit(messages.at(-1)?.text ?? '')}>
          {t('Retry','إعادة المحاولة')}
        </button>
      </p>}
    </div>
    <footer className="p-4 border-t border-line">
      <form className="flex items-end gap-2" onSubmit={e => { e.preventDefault(); void submit(draft) }}>
        <textarea ref={input} rows={2} dir="auto" aria-label={t('Your message','رسالتك')} maxLength={3000}
          placeholder={t('Ask Muftaraq…','اسألي مُفترق…')} value={draft} readOnly={busy}
          onChange={e => setDraft(e.target.value)} onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              void submit(draft)
            }
          }} />
        <button type="submit" disabled={busy || !draft.trim()} aria-label={t('Send','إرسال')}><ArrowUp /></button>
      </form>
      <div className="flex flex-wrap justify-between gap-1 mt-3 text-xs text-ink-muted">
        <span>{t('Demo archive, guests and metrics','الأرشيف والضيوف والأرقام الداخلية تجريبية')}</span>
        <Link onClick={hide} to={paths.studio.section(workspace, 'research') + '?topic=new'}>
          {t('Search the sources yourself', 'ابحثي في المصادر بنفسك')}
        </Link>
      </div>
    </footer>
  </aside>
}
