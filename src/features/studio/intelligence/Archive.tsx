import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft, ArrowRight, Search } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { DEMO_WORKSPACE_ID } from '@/data/seed/studioDemo'
import { useT } from '@/hooks/useT'
import { useStudioLocation } from '@/layouts/studio/useStudioLocation'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import { cn } from '@/utils/cn'
import { DashboardPanel as Panel } from '../dashboard/DashboardPanel'
import { loadDemo } from './model'

/**
 * The archive: old recordings from your programs, on one timeline.
 * Each recording says which program and episode it belongs to, how it can be
 * reused, and the episode idea it fits (linking to that idea).
 */
export default function Archive() {
  const {workspaceId,destination} = useStudioLocation()
  const t = useT()
  const locale = usePreferences(s=>s.locale)
  const text = (en:string,ar:string)=> locale==='ar'?ar:en
  return <div className="flex flex-col gap-4">
    <div>
      <h1 className="text-h3 font-semibold">{t(destination.label)}</h1>
      <p className="mt-1 text-small text-ink-muted">{text('Old recordings from your programs that you can reuse in new episodes.','تسجيلات قديمة من برامجك، تقدرين تعيدين استخدامها في حلقات جديدة.')}</p>
    </div>
    {workspaceId === DEMO_WORKSPACE_ID ? <Timeline/> :
      <Panel title={text('No archive in this workspace yet','لا يوجد أرشيف في مساحة العمل هذه بعد')}>
        <ButtonLink to={paths.studio.section(DEMO_WORKSPACE_ID,'archive')}>{text('Explore fictional demo','استكشاف العرض التجريبي الخيالي')}</ButtonLink>
      </Panel>}
  </div>
}

function Timeline() {
  const locale = usePreferences(s=>s.locale)
  const text = (en:string,ar:string)=> locale==='ar'?ar:en
  const Arrow = locale==='ar' ? ArrowLeft : ArrowRight
  const [params] = useSearchParams()
  const focus = params.get('record')
  const [data] = useState(()=>loadDemo(DEMO_WORKSPACE_ID))
  const [query,setQuery] = useState('')
  const [program,setProgram] = useState<string|null>(null)

  const records = data.archive.map(record=>{
    const episode = data.episodes.find(e=>e.id===record.episodeId)!
    return {record, episode,
      program: data.programs.find(p=>p.id===episode.programId)!,
      topic: data.topics[episode.topic]!,
      idea: data.opportunities.find(o=>o.id===record.ideaId)!}
  })
  const q = query.trim().toLowerCase()
  const visible = records
    .filter(r=>!program || r.program.id===program)
    .filter(r=>!q || [r.record.title,r.episode.title,r.program.name,r.topic,r.idea.title,r.record.reuse]
      .flatMap(n=>[n.ar,n.en]).concat(String(r.record.year)).join(' ').toLowerCase().includes(q))
    .sort((a,b)=>b.record.year-a.record.year)

  useEffect(()=>{ if (focus) document.getElementById(focus)?.scrollIntoView?.({block:'center'}) },[focus])

  const chip = 'pressable rounded-full border px-3 py-1.5 text-small'
  return <>
    <p className="self-start rounded-full border border-warning/40 bg-warning/10 px-3 py-1 text-caption font-medium text-warning-ink">
      {text('Fictional demo · 8 archive recordings','عرض خيالي · 8 تسجيلات أرشيفية')}
    </p>

    <div className="flex flex-wrap items-center gap-3">
      <label className="relative min-w-60 flex-1">
        <span className="sr-only">{text('Search the archive','ابحث في الأرشيف')}</span>
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"/>
        <input type="search" value={query} onChange={e=>setQuery(e.target.value)}
          placeholder={text('Search by title, program, topic or year','ابحث بالعنوان أو البرنامج أو الموضوع أو السنة')}
          className="block min-h-11 w-full rounded-sm border border-line bg-surface ps-9 pe-3 text-small"/>
      </label>
      <div role="group" aria-label={text('Program','البرنامج')} className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={!program} onClick={()=>setProgram(null)}
          className={cn(chip,!program?'border-transparent bg-accent-soft font-semibold text-ink':'border-line text-ink-muted hover:bg-elevated')}>
          {text('All programs','كل البرامج')}
        </button>
        {data.programs.map(p=><button key={p.id} type="button" aria-pressed={program===p.id} onClick={()=>setProgram(program===p.id?null:p.id)}
          className={cn(chip,program===p.id?'border-transparent bg-accent-soft font-semibold text-ink':'border-line text-ink-muted hover:bg-elevated')}>
          {p.name[locale]}
        </button>)}
      </div>
    </div>

    <p role="status" className="text-small text-ink-muted">{text(visible.length+' recordings','عدد التسجيلات: '+visible.length)}</p>

    {!visible.length ? <p className="rounded-sm bg-elevated p-3 text-small text-ink-muted">{text('No matching recordings.','لا توجد تسجيلات مطابقة.')}</p> :
    <ol className="relative grid gap-4 ps-20">
      <span aria-hidden="true" className="absolute inset-y-3 start-[3.25rem] w-0.5 rounded-full bg-[linear-gradient(180deg,var(--mf-brand-blue),var(--mf-brand-violet),var(--mf-brand-rose))] opacity-60"/>
      {visible.map(({record,episode,program:p,topic,idea})=><li key={record.id} id={record.id} className="relative scroll-mt-28">
        <span aria-hidden="true" className="absolute -start-20 top-4 w-12 text-end text-small font-semibold tabular-nums text-ink">{record.year}</span>
        <span aria-hidden="true" className="absolute -start-[1.9rem] top-[1.15rem] size-3.5 rounded-full border-2 border-brand-violet bg-canvas"/>
        <article className={cn('rounded-md border bg-surface p-4 shadow-sm',focus===record.id?'studio-step-current border-transparent':'border-line')}>
          <p className="text-caption text-ink-muted"><span className="sr-only">{record.year} · </span>{p.name[locale]} · {topic[locale]}</p>
          <h2 className="mt-1 text-h4 font-semibold text-ink">{record.title[locale]}</h2>
          <dl className="mt-3 grid gap-1 text-small sm:grid-cols-[auto_1fr] sm:gap-x-3">
            <dt className="text-ink-muted">{text('Related episode','الحلقة المرتبطة')}</dt>
            <dd className="text-ink">«{episode.title[locale]}»</dd>
            <dt className="text-ink-muted">{text('Use it for','تقدرين تستخدمينه في')}</dt>
            <dd className="text-ink">{record.reuse[locale]}</dd>
          </dl>
          <Link to={paths.studio.section(DEMO_WORKSPACE_ID,'opportunities')+'?idea='+idea.id}
            className="mt-3 inline-flex items-center gap-1.5 text-small font-semibold text-accent-ink hover:underline">
            {text('Fits the episode idea: ','يناسب فكرة حلقة: ')}{idea.title[locale]}<Arrow className="size-4" aria-hidden="true"/>
          </Link>
        </article>
      </li>)}
    </ol>}
  </>
}
