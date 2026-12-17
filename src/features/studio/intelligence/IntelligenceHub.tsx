import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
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

const route = (section:'analytics'|'opportunities'|'archive'|'production') => paths.studio.section(DEMO_WORKSPACE_ID,section)
const ideaUrl = (row:Row) => route('opportunities')+'?idea='+row.idea.id
const gapUrl = (row:Row) => route('analytics')+'?tab=gaps&gap='+row.gap.id
const archiveUrl = (row:Row) => route('archive')+'?record='+row.source.id
const link = 'text-accent-ink underline underline-offset-4'
const option = 'block w-full rounded-sm border border-line p-3 text-start hover:bg-elevated aria-current:bg-accent-soft'

function useLanguage() {
  const locale = usePreferences(s=>s.locale)
  return {locale, text:(en:string,ar:string)=>locale==='ar'?ar:en}
}

export default function IntelligenceHub() {
  const {workspaceId,activeTab} = useStudioLocation()
  const {text} = useLanguage()
  const t = useT()
  return <div className="flex flex-col gap-4">
    <h1 className="text-h3 font-semibold">{t(activeTab!.label)}</h1>
    {workspaceId === DEMO_WORKSPACE_ID ? <Demo/> :
      <Panel title={text('No listening data in this workspace','لا توجد بيانات استماع في مساحة العمل')}>
        <ButtonLink to={route(activeTab!.section==='archive'?'archive':activeTab!.section==='opportunities'?'opportunities':'analytics')+(activeTab?.panel==='gaps'?'?tab=gaps':'')}>
          {text('Explore fictional demo','استكشاف العرض التجريبي الخيالي')}
        </ButtonLink>
      </Panel>}
  </div>
}

function Demo() {
  const {section,activeTab} = useStudioLocation()
  const {locale,text} = useLanguage()
  const [data] = useState(()=>loadDemo(DEMO_WORKSPACE_ID))
  const rows = rank(data)
  return <>
    <p className="self-start rounded-full border border-warning/40 bg-warning/10 px-3 py-1 text-caption font-medium text-warning-ink">
      {text('Fictional demo · Synthetic sessions, November 1–28, 2026 · 3 programs, 12 episodes','عرض خيالي · جلسات محاكاة من ١ إلى ٢٨ نوفمبر ٢٠٢٦ · ٣ برامج و١٢ حلقة')}
    </p>
    {section==='archive'? <Archive rows={rows} data={data}/> :
      section==='opportunities'? <Ideas rows={rows} data={data}/> :
      activeTab?.panel==='gaps'? <Gaps rows={rows} data={data}/> : <Audience data={data} locale={locale}/>}
  </>
}

type Props = {rows:Row[];data:Dataset}

function Evidence({row}:{row:Row}) {
  const {locale,text} = useLanguage()
  return <div className="space-y-2 text-small">
    <h3 className="text-body font-semibold">{row.gap.name[locale]}</h3>
    <p>{text(
      row.requests+' of '+row.total+' topic sessions requested this subject ('+row.demand+'%). Only '+row.gap.minutes+' minutes cover it in “'+row.episode.title.en+'”, or '+row.coverage+'% of topic airtime.',
      'طلبت '+row.requests+' جلسة من أصل '+row.total+' هذا الموضوع ('+row.demand+'٪). تناولته حلقة «'+row.episode.title.ar+'» لمدة '+row.gap.minutes+' دقائق فقط، أي '+row.coverage+'٪ من زمن المحور.'
    )}</p>
    <p className="font-medium">{text('Unmet demand','الفارق بين الطلب والتغطية')} · {row.demand-row.coverage} {text('percentage points','نقطة مئوية')}</p>
  </div>
}

function Gaps({rows,data}:Props) {
  const {locale,text} = useLanguage()
  const [params] = useSearchParams()
  const selected = rows.find(r=>r.gap.id===params.get('gap'))
  const positions = [[18,17],[82,80],[50,12],[82,23],[50,86],[18,72]]
  const [focus,setFocus] = useState<number|null>(null)
  const connected = rows.filter(r=>focus===null || r.gap.topic===focus || r.gap.related===focus)
  const current = selected && connected.includes(selected) ? selected : connected[0]
  return <div className="grid items-start gap-4 xl:grid-cols-2">
    <Panel title={text('Demand vs. coverage','الطلب مقابل التغطية')} description={text('Share of topic sessions requesting more vs. share of topic airtime.','نسبة الجلسات التي طلبت المزيد مقابل نسبة وقت المحتوى.')}>
      <div className="grid grid-cols-[2fr_1fr_1fr] gap-2 pb-2 text-small font-semibold">
        <span>{text('Subject','الموضوع')}</span><span>{text('Demand','الطلب')}</span><span>{text('Coverage','التغطية')}</span>
      </div>
      {connected.map(row=><Link key={row.gap.id} to={gapUrl(row)} aria-current={current===row}
        className="grid grid-cols-[2fr_1fr_1fr] items-center gap-2 rounded-sm py-2 text-small hover:bg-elevated aria-current:bg-accent-soft">
        <span>{row.gap.name[locale]}</span>
        {[row.demand,row.coverage].map((value,i)=><span key={i} className="rounded-sm p-2 text-center" style={{background:'color-mix(in srgb, var('+(i?'--turquoise':'--violet')+') '+(10+value*.4)+'%, var(--mf-surface))'}}>{value}%</span>)}
      </Link>)}
    </Panel>
    <div className="grid gap-4">
      <Panel title={text('Topic relationships','ترابط المواضيع')} description={text('Select a topic to isolate shared gaps. Line weight reflects requests.','اختر موضوعًا لعرض الفجوات المشتركة. سمك الخط يعكس عدد الطلبات.')}>
        <div dir="ltr" className="relative h-56">
          <svg aria-hidden="true" className="absolute size-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="gap-link" x1="0" y1="0" x2="100" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="var(--mf-brand-blue)"/><stop offset="0.5" stopColor="var(--mf-brand-violet)"/><stop offset="1" stopColor="var(--mf-brand-rose)"/>
              </linearGradient>
            </defs>
            {/* Curved paths, like the forks elsewhere; the selected gap glows in the brand gradient. */}
            {connected.map(row=>{
              const [x1,y1]=positions[row.gap.topic], [x2,y2]=positions[row.gap.related]
              const bend=((x2-x1)+(y2-y1))*0.18
              return <path key={row.gap.id} d={`M${x1} ${y1} Q${(x1+x2)/2+bend} ${(y1+y2)/2-bend} ${x2} ${y2}`} fill="none"
                stroke={row===current?'url(#gap-link)':'var(--mf-line-strong)'} opacity={row===current?1:0.45} strokeLinecap="round"
                vectorEffect="non-scaling-stroke" strokeWidth={(row===current?2:1)+row.requests/35}/>
            })}
          </svg>
          {data.topics.map((name,i)=><button key={i} aria-pressed={focus===i}
            onClick={()=>setFocus(focus===i?null:i)} style={{left:positions[i][0]+'%',top:positions[i][1]+'%'}}
            className={'absolute max-w-[33%] -translate-x-1/2 -translate-y-1/2 rounded-full border px-3 py-1.5 text-caption font-semibold shadow-sm transition-colors '+
              (current && (current.gap.topic===i||current.gap.related===i) ? 'border-brand-violet bg-surface text-ink' : 'border-line bg-surface text-ink-muted')+
              ' aria-pressed:brand-path aria-pressed:border-transparent aria-pressed:text-white'}>{name[locale]}</button>)}
        </div>
      </Panel>
      <Panel title={text('Evidence','الأدلة')}>
        <Evidence row={current}/>
        <Link className={link} to={ideaUrl(current)}>{current.idea.title[locale]}</Link>
      </Panel>
    </div>
  </div>
}

function Ideas({rows,data}:Props) {
  const {locale,text} = useLanguage()
  const [params] = useSearchParams()
  const row = rows.find(r=>r.idea.id===params.get('idea')) ?? rows[0]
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
  return <div className="grid items-start gap-4 lg:grid-cols-2">
    <Panel title={text('Ranked episode ideas','أفكار الحلقات حسب الأولوية')} description={text('Score = 50% demand + 30% uncovered airtime + 20% audience share.','الدرجة = ٥٠٪ الطلب + ٣٠٪ زمن المحتوى غير المغطى + ٢٠٪ حصة الجمهور.')}>
      <div className="grid gap-2">{rows.map((item,i)=><Link key={item.idea.id} className={option} aria-current={item===row} to={ideaUrl(item)}>
        <span className="flex items-baseline gap-2">
          <span className="text-caption font-semibold text-ink-muted tabular-nums">{i+1}</span>
          <span className="flex-1 font-medium text-ink">{item.idea.title[locale]}</span>
          <span className="font-semibold tabular-nums">{item.score}<span className="text-caption font-normal text-ink-muted">/100</span></span>
        </span>
        {/* Score as a stretch of the brand path */}
        <span aria-hidden="true" className="mt-2 block h-1.5 overflow-hidden rounded-full bg-elevated">
          <span className="brand-path block h-full rounded-full" style={{width:item.score+'%'}}/>
        </span>
      </Link>)}</div>
    </Panel>
    <Panel title={row.idea.title[locale]} description={row.program.name[locale]+' · '+data.topics[row.gap.topic][locale]}>
      <div className="grid justify-items-start gap-4">
        <Evidence row={row}/>
        <p>{text('Audience share','حصة الجمهور')} · {row.interest}%</p>
        <Link className={link} to={gapUrl(row)}>{text('Inspect gap','عرض الفجوة')}</Link>
        <Link className={link} to={archiveUrl(row)}>{row.source.reuse[locale]} · {row.source.title[locale]}</Link>
      </div>
      {/* The idea's next step forks in two: a guest (Connect) or the episode itself (Workspace). */}
      <div className="mt-5 border-t border-line pt-4">
        <p className="text-small font-semibold text-ink">{text('Your idea forks here','من هنا تتفرّع فكرتك')}</p>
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
      </div>
    </Panel>
  </div>
}

function Archive({rows,data}:Props) {
  const {locale,text} = useLanguage()
  const [params] = useSearchParams()
  const [query,setQuery] = useState('')
  const visible = rows.filter(r=>[r.source.title,r.program.name,r.episode.title,r.gap.name,r.idea.title,data.topics[r.gap.topic]]
    .flatMap(name=>[name.ar,name.en]).concat(String(r.source.year)).join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>a.source.year-b.source.year)
  const current = visible.find(r=>r.source.id===params.get('record')) ?? visible[0]
  return <>
    <label>{text('Search archive','ابحث في الأرشيف')}
      <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={text('Title, topic, program or year','العنوان أو الموضوع أو البرنامج أو السنة')} className="mt-1 block w-full rounded-sm border border-line bg-surface p-3"/>
    </label>
    {!current ? <p role="status">{text('No matching records','لا توجد نتائج')}</p> :
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title={text('Historical timeline','التسلسل الزمني')+' · '+visible.length}>
          {/* The archive as a path through time: a brand line with a stop per record. */}
          <ol className="relative space-y-2 ps-6">
            <span aria-hidden="true" className="absolute inset-y-3 start-[7px] w-0.5 rounded-full bg-[linear-gradient(180deg,var(--mf-brand-blue),var(--mf-brand-violet),var(--mf-brand-rose))] opacity-60"/>
            {visible.map(r=><li key={r.source.id} className="relative">
              <span aria-hidden="true" className={'absolute -start-6 top-1/2 size-4 -translate-y-1/2 rounded-full border-[3px] bg-canvas '+(r===current?'border-brand-violet':'border-line')}/>
              <Link className={option} to={archiveUrl(r)} aria-current={r===current}><strong className="me-4 tabular-nums">{r.source.year}</strong>{r.source.title[locale]}</Link>
            </li>)}
          </ol>
        </Panel>
        <Panel title={current.source.title[locale]} description={current.source.year+' · '+data.topics[current.gap.topic][locale]}>
          <div className="grid gap-4">
            <h3 className="font-semibold">{text('Related episode','حلقة مرتبطة')}</h3>
            <p>{current.program.name[locale]} · {current.episode.title[locale]} · {current.episode.minutes} {text('min','دقيقة')}</p>
            <h3 className="font-semibold">{current.source.reuse[locale]}</h3>
            <Link className={link} to={ideaUrl(current)}>{current.idea.title[locale]}</Link>
            <Link className={link} to={gapUrl(current)}>{current.gap.name[locale]} · {current.requests} {text('requests','طلبًا')}</Link>
          </div>
        </Panel>
      </div>}
  </>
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
