import { useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router'
import { ArrowLeft, ArrowRight, Search } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { DEMO_WORKSPACE_ID } from '@/data/seed/studioDemo'
import { useT } from '@/hooks/useT'
import { useStudioLocation } from '@/layouts/studio/useStudioLocation'
import { paths } from '@/routes/paths'
import { usePreferences } from '@/stores/preferencesStore'
import { DashboardPanel as Panel } from '../dashboard/DashboardPanel'
import { useStudioProjects } from '../production/useStudioProjects'
import { Audience } from './Audience'
import { loadDemo, rank, type Dataset, type Row } from './model'

/**
 * Insights Hub — two views instead of four:
 *  1. Your audience: who listens and what they ask for.
 *  2. Your next episode ideas: each idea read as one path —
 *     why (the knowledge gap) → the idea → what the archive offers → where it forks next.
 * Gaps, ideas and archive records are one-to-one in the data, so they live on one card.
 * Old links (?tab=gaps&gap=…, /archive?record=…) open the matching idea.
 */
const route = (section:'analytics'|'opportunities'|'production') => paths.studio.section(DEMO_WORKSPACE_ID,section)
const ideaUrl = (row:Row) => route('opportunities')+'?idea='+row.idea.id

/** True on the retired /archive URL (useStudioLocation folds it into the ideas tab). */
function useArchiveUrl() {
  return useLocation().pathname.split('/')[3]==='archive'
}

function useLanguage() {
  const locale = usePreferences(s=>s.locale)
  return {locale, text:(en:string,ar:string)=>locale==='ar'?ar:en}
}

export default function IntelligenceHub() {
  const {workspaceId,activeTab} = useStudioLocation()
  const [params] = useSearchParams()
  const archiveUrl = useArchiveUrl()
  const {text} = useLanguage()
  const t = useT()
  // Retired tabs fold into the ideas view.
  if (workspaceId !== DEMO_WORKSPACE_ID && (archiveUrl || params.get('tab')==='gaps'))
    return <Navigate replace to={paths.studio.section(workspaceId,'opportunities')}/>
  return <div className="flex flex-col gap-4">
    <h1 className="text-h3 font-semibold">{t(activeTab!.label)}</h1>
    {workspaceId === DEMO_WORKSPACE_ID ? <Demo/> :
      <Panel title={text('No listening data in this workspace','لا توجد بيانات استماع في مساحة العمل')}>
        <ButtonLink to={route(activeTab!.section==='opportunities'?'opportunities':'analytics')}>
          {text('Explore fictional demo','استكشاف العرض التجريبي الخيالي')}
        </ButtonLink>
      </Panel>}
  </div>
}

function Demo() {
  const {section} = useStudioLocation()
  const [params] = useSearchParams()
  const archiveUrl = useArchiveUrl()
  const {locale,text} = useLanguage()
  const [data] = useState(()=>loadDemo(DEMO_WORKSPACE_ID))
  const rows = rank(data)

  if (archiveUrl || params.get('tab')==='gaps') {
    const idea = archiveUrl
      ? data.archive.find(a=>a.id===params.get('record'))?.ideaId
      : data.opportunities.find(o=>o.gapId===params.get('gap'))?.id
    return <Navigate replace to={route('opportunities')+(idea?'?idea='+idea:'')}/>
  }

  return <>
    <p className="self-start rounded-full border border-warning/40 bg-warning/10 px-3 py-1 text-caption font-medium text-warning-ink">
      {text('Fictional demo · Synthetic sessions, November 1–28, 2026 · 3 programs, 12 episodes','عرض خيالي · جلسات محاكاة من 1 إلى 28 نوفمبر 2026 · 3 برامج و12 حلقة')}
    </p>
    {section==='opportunities' ? <Ideas rows={rows} data={data}/> : <>
      <Audience data={data} locale={locale} overallFooter={<NextIdeasBridge top={rows[0]!}/>}/>
    </>}
  </>
}

/** Ends the audience view by pointing at what it means: the ideas it produced. */
function NextIdeasBridge({top}:{top:Row}) {
  const {locale,text} = useLanguage()
  const Arrow = locale==='ar' ? ArrowLeft : ArrowRight
  return <Link to={route('opportunities')} className="studio-step-current pressable flex flex-wrap items-center gap-3 rounded-md p-4 hover:shadow-md">
    <span className="min-w-0 flex-1">
      <span className="block text-small text-ink-muted">{text('What this means for your next episode','ماذا يعني هذا لحلقتك القادمة؟')}</span>
      <span className="mt-1 block text-body font-semibold text-ink">
        {text('Your audience asks most about ','أكثر ما يطلبه جمهورك ولم تغطّه بعد: ')}«{top.gap.name[locale]}»
      </span>
    </span>
    <span className="inline-flex items-center gap-2 text-small font-semibold text-accent-ink">
      {text('See your next episode ideas','شوف أفكار حلقاتك القادمة')}<Arrow className="size-4" aria-hidden="true"/>
    </span>
  </Link>
}

type Props = {rows:Row[];data:Dataset}

function Ideas({rows,data}:Props) {
  const {locale,text} = useLanguage()
  const [params] = useSearchParams()
  const [query,setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const visible = rows.filter(r=>!q || [r.idea.title,r.gap.name,r.source.title,r.program.name,r.episode.title,data.topics[r.gap.topic]]
    .flatMap(name=>[name.ar,name.en]).concat(String(r.source.year)).join(' ').toLowerCase().includes(q))
  const row = visible.find(r=>r.idea.id===params.get('idea')) ?? visible[0]

  return <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
    <Panel title={text('Ranked by what your audience needs','مرتّبة حسب حاجة جمهورك')}
      description={text('Priority = 50% audience demand + 30% missing coverage + 20% audience size.','الأولوية = 50٪ طلب الجمهور + 30٪ نقص التغطية + 20٪ حجم الجمهور.')}>
      <label className="relative mb-3 block">
        <span className="sr-only">{text('Search ideas, topics and archive','ابحث في الأفكار والمواضيع والأرشيف')}</span>
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"/>
        <input type="search" value={query} onChange={e=>setQuery(e.target.value)}
          placeholder={text('Search ideas, topics, programs or archive','ابحث في الأفكار أو المواضيع أو البرامج أو الأرشيف')}
          className="block min-h-11 w-full rounded-sm border border-line bg-surface ps-9 pe-3 text-small"/>
      </label>
      {!visible.length ? <p role="status" className="rounded-sm bg-elevated p-3 text-small text-ink-muted">{text('No matching ideas','لا توجد أفكار مطابقة')}</p> :
        <ol className="grid gap-2">{visible.map(item=><li key={item.idea.id}>
          <Link to={ideaUrl(item)} aria-current={item===row}
            className="block rounded-sm border border-line p-3 text-start hover:bg-elevated aria-current:border-transparent aria-current:bg-accent-soft">
            <span className="flex items-baseline gap-2">
              <span className="text-caption font-semibold text-ink-muted tabular-nums">{rows.indexOf(item)+1}</span>
              <span className="flex-1 font-medium text-ink">{item.idea.title[locale]}</span>
              <span className="font-semibold tabular-nums">{item.score}<span className="text-caption font-normal text-ink-muted">/100</span></span>
            </span>
            <span className="mt-1 block text-caption text-ink-muted">{data.topics[item.gap.topic][locale]} · {item.gap.name[locale]}</span>
            <span aria-hidden="true" className="mt-2 block h-1.5 overflow-hidden rounded-full bg-elevated">
              <span className="brand-path block h-full rounded-full" style={{width:item.score+'%'}}/>
            </span>
          </Link>
        </li>)}</ol>}
    </Panel>
    {row ? <IdeaPath row={row} data={data}/> : null}
  </div>
}

/** One idea, read as a path: why → archive → where it forks next. */
function IdeaPath({row,data}:{row:Row;data:Dataset}) {
  const {locale,text} = useLanguage()
  const {projects,loading,error,create,reload} = useStudioProjects(DEMO_WORKSPACE_ID)
  const [saving,setSaving] = useState(false)
  const existing = projects.find(p=>p.opportunityId===row.idea.id)
  async function createEpisode() {
    setSaving(true)
    try {
      await create({title:row.idea.title[locale],priority:row.score>=55?'high':'normal',dueDate:null,
        opportunityId:row.idea.id,description:[row.program.name[locale],row.gap.name[locale],row.source.reuse[locale]+': '+row.source.title[locale],ideaUrl(row)].join('\n')})
    } catch { /* The repository hook presents a retry action below. */ }
    finally { setSaving(false) }
  }

  return <section aria-labelledby="idea-title" className="rounded-md border border-line bg-surface p-4 shadow-sm sm:p-6 lg:sticky lg:top-[calc(var(--mf-studio-topbar)+1rem)]">
    <p className="text-caption font-medium text-ink-muted">{row.program.name[locale]} · {data.topics[row.gap.topic][locale]}</p>
    <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
      <h2 id="idea-title" className="text-h2 text-ink">{row.idea.title[locale]}</h2>
      <span className="studio-step-current rounded-full px-3 py-1 text-small font-semibold tabular-nums">
        {text('Priority','الأولوية')} {row.score}/100
      </span>
    </div>

    <ol className="relative mt-6 grid gap-6 ps-10">
      <span aria-hidden="true" className="absolute inset-y-2 start-[13px] w-0.5 rounded-full bg-[linear-gradient(180deg,var(--mf-brand-blue),var(--mf-brand-violet),var(--mf-brand-rose))] opacity-60"/>

      <Stop n={1} title={text('Why this episode?','ليش هذي الحلقة؟')}>
        <p className="font-semibold text-ink">{row.gap.name[locale]}</p>
        <div className="mt-3 grid gap-2">
          <Meter label={text('Audience asking for it','طلب الجمهور')} value={row.demand} tint="var(--violet)"/>
          <Meter label={text('What you cover today','تغطيتك الحالية')} value={row.coverage} tint="var(--turquoise)"/>
        </div>
        <p className="mt-3 text-small text-ink-muted">{text(
          row.requests+' of '+row.total+' sessions on this topic asked for it; “'+row.episode.title.en+'” covers it in only '+row.gap.minutes+' minutes.',
          'طلبته '+row.requests+' جلسة من أصل '+row.total+' في هذا المحور، وتناولته حلقة «'+row.episode.title.ar+'» في '+row.gap.minutes+' دقائق فقط.'
        )}</p>
      </Stop>

      <Stop n={2} title={text('From the archive','من الأرشيف')}>
        <p className="font-semibold text-ink">{row.source.reuse[locale]}</p>
        <p className="mt-1 text-small text-ink-muted">
          <span className="tabular-nums">{row.source.year}</span> · {row.source.title[locale]}
        </p>
      </Stop>

      <Stop n={3} title={text('Your idea forks here','من هنا تتفرّع فكرتك')}>
        <IdeaFork/>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-line p-3" style={{background:'color-mix(in srgb, var(--peach) 10%, var(--mf-surface))'}}>
            <p className="text-caption text-ink-muted">{text('Meet the right guest','لاقِ ضيفك المناسب')}</p>
            <ButtonLink className="mt-2 w-full" variant="secondary" to={paths.studio.section(DEMO_WORKSPACE_ID,'connect')+'?topic='+row.gap.topic+'&idea='+row.idea.id}>
              {text('Find guests','البحث عن ضيوف')}
            </ButtonLink>
          </div>
          <div className="rounded-md border border-line p-3" style={{background:'color-mix(in srgb, var(--violet) 10%, var(--mf-surface))'}}>
            <p className="text-caption text-ink-muted">{text('Prepare the episode','جهّز الحلقة')}</p>
            <div className="mt-2 grid gap-2">
              {error ? <Button onClick={()=>void reload()}>{text('Could not save or load. Retry','تعذر الحفظ أو التحميل. أعد المحاولة')}</Button> :
                existing ? <><p role="status" className="text-small">{text('Linked project','المشروع المرتبط')} · {existing.title}</p>
                  <ButtonLink to={route('production')+'?episode='+existing.id}>{text('Open episode preparation','فتح إعداد الحلقة')}</ButtonLink></> :
                <Button disabled={saving||loading} onClick={createEpisode}>{text('Create episode project','إنشاء مشروع حلقة')}</Button>}
            </div>
          </div>
        </div>
      </Stop>
    </ol>
  </section>
}

function Stop({n,title,children}:{n:number;title:string;children:ReactNode}) {
  return <li className="relative">
    <span aria-hidden="true" className="absolute -start-10 top-0 flex size-7 items-center justify-center rounded-full border-2 border-brand-violet bg-canvas text-caption font-semibold tabular-nums text-ink">{n}</span>
    <h3 className="text-small font-semibold text-ink-muted">{title}</h3>
    <div className="mt-2">{children}</div>
  </li>
}

function Meter({label,value,tint}:{label:string;value:number;tint:string}) {
  return <div className="grid grid-cols-[minmax(7rem,auto)_1fr_3rem] items-center gap-3 text-small">
    <span className="text-ink-muted">{label}</span>
    <span className="h-2.5 overflow-hidden rounded-full bg-elevated">
      <span className="block h-full rounded-full" style={{width:Math.max(value,2)+'%',background:tint}}/>
    </span>
    <strong className="text-end tabular-nums">{value}%</strong>
  </div>
}

/** The studio's curved fork, small: one stem splitting toward the two next steps. */
function IdeaFork() {
  return <div aria-hidden="true" className="relative hidden h-10 sm:block">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" className="absolute inset-0 size-full overflow-visible">
      <defs>
        <linearGradient id="idea-guest" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0.3" stopColor="var(--mf-brand-violet)"/><stop offset="1" stopColor="var(--peach)"/>
        </linearGradient>
        <linearGradient id="idea-episode" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0.3" stopColor="var(--mf-brand-violet)"/><stop offset="1" stopColor="var(--violet)"/>
        </linearGradient>
      </defs>
      <path d="M50 0 V35" stroke="var(--mf-brand-violet)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
      <path d="M50 35 C50 70 25 65 25 100" stroke="url(#idea-guest)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
      <path d="M50 35 C50 70 75 65 75 100" stroke="url(#idea-episode)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
    </svg>
    <span className="absolute start-1/2 top-[35%] size-3 -translate-y-1/2 rounded-full border-[3px] border-brand-violet bg-canvas ltr:-translate-x-1/2 rtl:translate-x-1/2"/>
  </div>
}
