import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft, ArrowRight, CircleCheck, Clock, Headphones, Mic, Timer, Users } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { DEMO_WORKSPACE_ID } from '@/data/seed/studioDemo'
import type { Locale } from '@/locales/types'
import { paths } from '@/routes/paths'
import { cn } from '@/utils/cn'
import { DashboardPanel as Panel } from '../dashboard/DashboardPanel'
import { summarize, type Dataset } from './model'

/**
 * "Your audience": pick one published episode and see everything about it —
 * listeners, sessions, hours, completion, average time listened (each compared
 * with the average of your episodes), daily trend, where listeners drop off,
 * and what they asked for next. "All episodes" shows the same view for everything.
 */
const colors = ['var(--violet)','var(--turquoise)','var(--peach)','var(--periwinkle)','var(--mf-brand-rose)','var(--mf-brand-blue)']
const field = 'block rounded-sm border border-line bg-surface p-2 text-ink'
const mean = (values:number[]) => values.reduce((a,b)=>a+b,0)/(values.length||1)

export function Audience({data,locale,overallFooter}:{data:Dataset;locale:Locale;overallFooter?:ReactNode}) {
  const t = (en:string,ar:string)=> locale==='ar'?ar:en
  const [start,setStart] = useState('2026-11-01')
  const [end,setEnd] = useState('2026-11-28')
  const [topic,setTopic] = useState(-1)
  // ?episode=… (e.g. from a published episode in the library) opens that episode directly.
  const requested = useSearchParams()[0].get('episode')
  const [episodeId,setEpisodeId] = useState<string|null>(()=>data.episodes.some(e=>e.id===requested)?requested:null)
  const selected = data.episodes.find(e=>e.id===episodeId) ?? null
  const stats = summarize(data,start,end,selected?-1:topic,episodeId)
  const peak = Math.max(...stats.days.values(),1)
  const tiles = stats.counts.map((count,i)=>({count,i})).filter(x=>x.count).sort((a,b)=>b.count-a.count)
  const split = Math.ceil(tiles.length/2)
  const groups = [tiles.slice(0,split),tiles.slice(split)].filter(g=>g.length)
  const validRange = !!start && !!end && start<=end

  // The average episode in the same period, so one episode's numbers mean something.
  const each = data.episodes.map(e=>summarize(data,start,end,-1,e.id))
  const avg = {
    listeners: Math.round(mean(each.map(s=>s.listeners))),
    count: Math.round(mean(each.map(s=>s.count))),
    hours: mean(each.map(s=>Number(s.hours))).toFixed(1),
    completion: Math.round(mean(each.map(s=>s.retention[4]))),
    minutes: Math.round(mean(each.filter(s=>s.count).map(s=>Number(s.hours)*60/s.count))),
  }
  const minutes = stats.count ? Math.round(Number(stats.hours)*60/stats.count) : 0
  const compare = (value:string|number) => selected ? t('Your average episode: ','متوسط حلقاتك: ')+value : undefined

  function pick(id:string|null) {
    setEpisodeId(id)
    setTopic(-1)
    document.getElementById('episode-stats')?.scrollIntoView?.({behavior:'smooth',block:'start'})
  }

  return <>
    <EpisodePicker data={data} locale={locale} selected={episodeId} onPick={pick} start={start} end={end}/>

    <div id="episode-stats" className="flex scroll-mt-24 flex-wrap items-end gap-3 text-small">
      <label>{t('From','من')}<input type="date" className={field} min="2026-11-01" max={end} value={start} onChange={e=>setStart(e.target.value)}/></label>
      <label>{t('Through','إلى')}<input type="date" className={field} min={start} max="2026-11-28" value={end} onChange={e=>setEnd(e.target.value)}/></label>
      <Button variant="secondary" onClick={()=>{setStart('2026-11-01');setEnd('2026-11-28');setTopic(-1)}}>{t('Reset dates','إعادة ضبط الفترة')}</Button>
    </div>

    {selected ? <div className="studio-step-current flex flex-wrap items-center justify-between gap-3 rounded-md p-4">
      <div className="min-w-0">
        <p className="text-caption text-ink-muted">{t('Showing one episode','تعرض الآن حلقة واحدة')}</p>
        <h2 className="text-h3 text-ink">{selected.title[locale]}</h2>
        <p className="text-small text-ink-muted">
          {data.programs.find(p=>p.id===selected.programId)?.name[locale]} · {data.topics[selected.topic][locale]} · <span className="tabular-nums">{selected.minutes}</span> {t('min','دقيقة')}
        </p>
      </div>
      <Button variant="secondary" onClick={()=>pick(null)}>{t('Show all episodes','عرض كل الحلقات')}</Button>
    </div> : null}

    {!validRange || !stats.count ? <p role="status">{t('No sessions in this range. Choose dates in November 1–28, 2026.','لا توجد جلسات. اختر فترة بين 1 و28 نوفمبر 2026.')}</p> : <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5" aria-live="polite">
        <Kpi label={t('Listeners','المستمعون')} value={stats.listeners} note={compare(avg.listeners)} icon={<Users/>}/>
        <Kpi label={t('Sessions','الجلسات')} value={stats.count} note={compare(avg.count)} icon={<Headphones/>}/>
        <Kpi label={t('Listening hours','ساعات الاستماع')} value={stats.hours} note={compare(avg.hours)} icon={<Clock/>}/>
        <Kpi label={t('Finished it','أكملوها للنهاية')} value={stats.retention[4]+'%'} note={compare(avg.completion+'%')} icon={<CircleCheck/>}/>
        <Kpi label={t('Avg. time listened','متوسط مدة الاستماع')} value={minutes+' '+t('min','د')} note={compare(avg.minutes+' '+t('min','د'))} icon={<Timer/>}/>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={t('Daily sessions','الجلسات اليومية')} description={t('November 2026 · Peak','نوفمبر 2026 · الذروة')+' '+peak}>
          <div dir="ltr" className="flex h-44 items-end gap-1 border-b border-line">
            {Array.from(stats.days,([date,n])=><button type="button" key={date} title={date+' · '+n} aria-label={date+' · '+n}
              className="group relative h-full flex-1 hover:bg-elevated" onClick={()=>{setStart(date);setEnd(date)}}>
              <span className="absolute inset-x-0 bottom-0 rounded-t-sm" style={{height:85*n/peak+'%',background:'linear-gradient(var(--turquoise),var(--periwinkle))'}}/>
              <span className="absolute inset-x-0 top-0 text-caption opacity-0 group-hover:opacity-100 group-focus:opacity-100">{n}</span>
            </button>)}
          </div>
          <div dir="ltr" className="flex justify-between text-caption"><span>{start}</span><span>{end}</span></div>
        </Panel>
        <Panel title={t('Where listeners drop off','وين يوقف المستمعون؟')} description={t('Share of sessions that reached each point of the episode','نسبة الجلسات التي وصلت كل نقطة من الحلقة')}>
          {stats.retention.map((n,i)=><div key={i} className="flex min-h-10 items-center gap-3">
            <span className="w-12 text-small">{i*25}%</span>
            <span className="h-3 flex-1 rounded-full bg-elevated"><span className="block h-full rounded-full" style={{width:n+'%',background:colors[0]}}/></span>
            <strong className="w-12 text-end">{n}%</strong>
          </div>)}
        </Panel>
      </div>

      {/* One episode: only what belongs to it. All episodes: interests and the top list. */}
      {selected ? <Requests data={data} locale={locale} episodeId={selected.id} start={start} end={end}/> :
      <div className="grid items-start gap-4 xl:grid-cols-2">
          <Panel title={t('Audience interests','اهتمامات الجمهور')}
            description={t('Area represents sessions. Select a topic to focus the whole page on it.','المساحة تمثل عدد الجلسات. اختر موضوعًا لتركّز الصفحة كلها عليه.')}
            action={topic>=0 ? <Button size="sm" variant="secondary" onClick={()=>setTopic(-1)}>{t('Show all topics','عرض كل المواضيع')}</Button> : undefined}>
            {topic>=0 ? <p className="mb-3 text-small text-ink-muted" aria-live="polite">
              {t('Showing only: ','تعرض الآن فقط: ')}<strong className="text-ink">{data.topics[topic][locale]}</strong>
            </p> : null}
            <div className="flex h-60 gap-1">
              {groups.map(group=><div key={group[0].i} className="flex min-w-0 flex-col gap-1" style={{flex:group.reduce((n,x)=>n+x.count,0)}}>
                {group.map(({count,i})=><button key={i} aria-pressed={topic===i} className="min-h-0 overflow-auto rounded-sm px-2 font-semibold hover:underline"
                  style={{flex:count,background:'color-mix(in srgb, '+colors[i]+' 32%, var(--mf-surface))'}}
                  onClick={()=>setTopic(topic===i?-1:i)}>{data.topics[i][locale]} · {count}</button>)}
              </div>)}
            </div>
          </Panel>
        <TopEpisodes data={data} locale={locale} topic={topic} days={stats.days} onPick={pick}/>
      </div>}
    </>}
    {selected ? null : overallFooter}
  </>
}

function Kpi({label,value,note,icon}:{label:string;value:ReactNode;note?:string;icon:ReactNode}) {
  return <article className="studio-kpi grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 rounded-md border p-4">
    <span className="col-start-2 row-span-2 row-start-1 flex size-9 items-center justify-center rounded-full [&_svg]:size-5">{icon}</span>
    <p className="text-small font-medium text-ink">{label}</p>
    <p className="text-h2 font-semibold leading-tight text-ink tabular-nums">{value}</p>
    {note ? <p className="col-span-2 text-caption text-ink-muted tabular-nums">{note}</p> : null}
  </article>
}

/** Choose one published episode, grouped by program, or all of them. */
function EpisodePicker({data,locale,selected,onPick,start,end}:{data:Dataset;locale:Locale;selected:string|null;onPick:(id:string|null)=>void;start:string;end:string}) {
  const t = (en:string,ar:string)=> locale==='ar'?ar:en
  const count = (id:string) => data.sessions.filter(s=>s.episodeId===id && s.date>=start && s.date<=end).length
  const item = 'pressable flex items-center justify-between gap-2 rounded-sm border px-3 py-2 text-start text-small'
  return <Panel title={t('Choose an episode','اختر حلقة')}
    description={t('Your episodes grouped by program. Pick one to see all of its numbers, or view all of them together.','حلقاتك مقسومة حسب البرنامج. اختر حلقة لتشوف إحصائياتها كاملة، أو اعرض كل حلقاتك معًا.')}
    action={<button type="button" aria-pressed={selected===null} onClick={()=>onPick(null)}
      className={cn(item,'shrink-0',selected===null?'border-transparent bg-accent-soft font-semibold text-ink':'border-line text-ink-muted hover:bg-elevated')}>
      {t('All episodes','كل الحلقات')}
    </button>}>
    <div className="grid gap-4 md:grid-cols-3">{data.programs.map(program=><div key={program.id}>
      <h3 className="mb-2 flex items-center gap-1.5 text-small font-semibold text-ink">
        <Mic className="size-4 text-ink-muted" aria-hidden="true"/>
        <span className="text-ink-muted font-normal">{t('Program:','برنامج:')}</span>{program.name[locale]}
      </h3>
      <ul className="grid gap-1.5">{data.episodes.filter(e=>e.programId===program.id).map(e=><li key={e.id}>
        <button type="button" aria-pressed={selected===e.id} onClick={()=>onPick(e.id)}
          className={cn(item,'w-full',selected===e.id?'studio-step-current border-transparent font-semibold text-ink':'border-line text-ink hover:bg-elevated')}>
          <span className="truncate">{e.title[locale]}</span>
          <span className="shrink-0 text-caption text-ink-muted tabular-nums">{count(e.id)} {t('sessions','جلسة')}</span>
        </button>
      </li>)}</ul>
    </div>)}</div>
  </Panel>
}

/** What this episode's listeners asked to hear more about — each request leads to an idea. */
function Requests({data,locale,episodeId,start,end}:{data:Dataset;locale:Locale;episodeId:string;start:string;end:string}) {
  const t = (en:string,ar:string)=> locale==='ar'?ar:en
  const Arrow = locale==='ar' ? ArrowLeft : ArrowRight
  const sessions = data.sessions.filter(s=>s.episodeId===episodeId && s.date>=start && s.date<=end)
  const counts = new Map<string,number>()
  for (const s of sessions) if (s.requestId) counts.set(s.requestId,(counts.get(s.requestId)??0)+1)
  const rows = [...counts].map(([gapId,n])=>({gap:data.gaps.find(g=>g.id===gapId)!,idea:data.opportunities.find(o=>o.gapId===gapId)!,n}))
    .sort((a,b)=>b.n-a.n)
  return <Panel title={t('What its listeners asked for next','وش طلب مستمعوها بعدها؟')}
    description={t('Requests for more, raised while listening to this episode.','طلبات «أبغى أكثر» اللي سجّلها المستمعون أثناء هذي الحلقة.')}>
    {!rows.length ? <p className="rounded-sm bg-elevated p-3 text-small text-ink-muted">{t('No requests in this period.','ما فيه طلبات في هذي الفترة.')}</p> :
      <ul className="grid gap-3">{rows.map(({gap,idea,n})=><li key={gap.id} className="rounded-md border border-line p-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-semibold text-ink">{gap.name[locale]}</span>
          <span className="shrink-0 text-small tabular-nums"><strong>{n}</strong> <span className="text-caption text-ink-muted">{t('requests','طلب')} · <bdi dir="ltr">{Math.round(100*n/sessions.length)}%</bdi></span></span>
        </div>
        <Link to={paths.studio.section(DEMO_WORKSPACE_ID,'opportunities')+'?idea='+idea.id}
          className="mt-2 inline-flex items-center gap-1.5 text-small font-semibold text-accent-ink hover:underline">
          {t('Episode idea: ','فكرة حلقة: ')}{idea.title[locale]}<Arrow className="size-4" aria-hidden="true"/>
        </Link>
      </li>)}</ul>}
  </Panel>
}

/** Which episodes people actually listen to, in the chosen period. Selecting one focuses the page on it. */
function TopEpisodes({data,locale,topic,days,onPick}:{data:Dataset;locale:Locale;topic:number;days:Map<string,number>;onPick:(id:string)=>void}) {
  const t = (en:string,ar:string)=> locale==='ar'?ar:en
  const ranked = data.episodes
    .filter(e=>topic<0 || e.topic===topic)
    .map(e=>({e,count:data.sessions.filter(s=>s.episodeId===e.id && days.has(s.date)).length}))
    .sort((a,b)=>b.count-a.count)
    .slice(0,5)
  const max = Math.max(...ranked.map(r=>r.count),1)
  return <Panel title={t('Most listened episodes','حلقاتك الأكثر استماعًا')}
    description={t('Listening sessions per episode in the chosen period. Select one to see its full numbers.','جلسات الاستماع لكل حلقة في الفترة المختارة. اختر حلقة لتشوف إحصائياتها كاملة.')}>
    <ol className="grid gap-1">
      {ranked.map(({e,count},i)=><li key={e.id}>
        <button type="button" onClick={()=>onPick(e.id)}
          className="pressable grid w-full grid-cols-[1.5rem_1fr] items-start gap-x-2 rounded-sm p-2 text-start hover:bg-elevated">
          <span className="pt-0.5 text-caption font-semibold text-ink-muted tabular-nums">{i+1}</span>
          <span className="min-w-0">
            <span className="flex items-baseline justify-between gap-3">
              <span className="truncate text-small font-semibold text-ink">{e.title[locale]}</span>
              <span className="shrink-0 text-small tabular-nums"><strong>{count}</strong> <span className="text-caption text-ink-muted">{t('sessions','جلسة')}</span></span>
            </span>
            <span className="block text-caption text-ink-muted">{data.programs.find(p=>p.id===e.programId)?.name[locale]} · {data.topics[e.topic][locale]}</span>
            <span aria-hidden="true" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-elevated">
              <span className="brand-path block h-full rounded-full" style={{width:100*count/max+'%'}}/>
            </span>
          </span>
        </button>
      </li>)}
    </ol>
  </Panel>
}
