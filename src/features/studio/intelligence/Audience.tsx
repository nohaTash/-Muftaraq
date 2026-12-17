import { useState } from 'react'
import { Clock, Headphones, Users, CircleCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { DashboardPanel as Panel } from '../dashboard/DashboardPanel'
import { DashboardKpiCard as Metric } from '../dashboard/DashboardKpiCard'
import { summarize, type Dataset } from './model'
import type { Locale } from '@/locales/types'

const colors = ['var(--violet)','var(--turquoise)','var(--peach)','var(--periwinkle)','var(--mf-brand-rose)','var(--mf-brand-blue)']
const field = 'block rounded-sm border border-line bg-surface p-2 text-ink'

export function Audience({data,locale}:{data:Dataset;locale:Locale}) {
  const t = (en:string,ar:string)=> locale==='ar'?ar:en
  const [start,setStart] = useState('2026-11-01')
  const [end,setEnd] = useState('2026-11-28')
  const [topic,setTopic] = useState(-1)
  const stats = summarize(data,start,end,topic)
  const peak = Math.max(...stats.days.values(),1)
  const tiles = stats.counts.map((count,i)=>({count,i})).filter(x=>x.count).sort((a,b)=>b.count-a.count)
  const split = Math.ceil(tiles.length/2)
  const groups = [tiles.slice(0,split),tiles.slice(split)].filter(g=>g.length)
  return <>
    <div className="flex flex-wrap items-end gap-3 text-small">
      <label>{t('From','من')}<input type="date" className={field} min="2026-11-01" max={end} value={start} onChange={e=>setStart(e.target.value)}/></label>
      <label>{t('Through','إلى')}<input type="date" className={field} min={start} max="2026-11-28" value={end} onChange={e=>setEnd(e.target.value)}/></label>
      <label>{t('Topic','الموضوع')}<select className={field} value={topic} onChange={e=>setTopic(+e.target.value)}>
        <option value={-1}>{t('All topics','كل المواضيع')}</option>
        {data.topics.map((name,i)=><option key={i} value={i}>{name[locale]}</option>)}
      </select></label>
      <Button variant="secondary" onClick={()=>{setStart('2026-11-01');setEnd('2026-11-28');setTopic(-1)}}>{t('Reset','إعادة ضبط')}</Button>
    </div>
    {!start || !end || start>end || !stats.count ? <p role="status">{t('No sessions in this range. Choose dates in November 1–28, 2026.','لا توجد جلسات. اختر فترة بين ١ و٢٨ نوفمبر ٢٠٢٦.')}</p> : <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-live="polite">
        <Metric label={t('Listeners','المستمعون')} value={stats.listeners} icon={<Users/>}/>
        <Metric label={t('Sessions','الجلسات')} value={stats.count} icon={<Headphones/>}/>
        <Metric label={t('Listening hours','ساعات الاستماع')} value={stats.hours} icon={<Clock/>}/>
        <Metric label={t('Completion','الإكمال')} value={stats.retention[4]+'%'} icon={<CircleCheck/>}/>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={t('Daily sessions','الجلسات اليومية')} description={t('November 2026 · Peak','نوفمبر ٢٠٢٦ · الذروة')+' '+peak}>
          <div dir="ltr" className="flex h-44 items-end gap-1 border-b border-line">
            {Array.from(stats.days,([date,n])=><button type="button" key={date} title={date+' · '+n} aria-label={date+' · '+n}
              className="group relative h-full flex-1 hover:bg-elevated" onClick={()=>{setStart(date);setEnd(date)}}>
              <span className="absolute inset-x-0 bottom-0 rounded-t-sm" style={{height:85*n/peak+'%',background:'linear-gradient(var(--turquoise),var(--periwinkle))'}}/>
              <span className="absolute inset-x-0 top-0 text-caption opacity-0 group-hover:opacity-100 group-focus:opacity-100">{n}</span>
            </button>)}
          </div>
          <div dir="ltr" className="flex justify-between text-caption"><span>{start}</span><span>{end}</span></div>
        </Panel>
        <Panel title={t('Audience retention','الاحتفاظ بالجمهور')} description={t('Sessions reaching each point in the episode','نسبة الجلسات التي بلغت كل نقطة من الحلقة')}>
          {stats.retention.map((n,i)=><div key={i} className="flex min-h-10 items-center gap-3">
            <span className="w-12 text-small">{i*25}%</span>
            <span className="h-3 flex-1 rounded-full bg-elevated"><span className="block h-full rounded-full" style={{width:n+'%',background:colors[0]}}/></span>
            <strong className="w-12 text-end">{n}%</strong>
          </div>)}
        </Panel>
      </div>
      <Panel title={t('Audience interests','اهتمامات الجمهور')} description={t('Area represents sessions. Select a tile to filter.','المساحة تمثل عدد الجلسات. اختر مساحة للتصفية.')}>
        <div className="flex h-60 gap-1">
          {groups.map(group=><div key={group[0].i} className="flex min-w-0 flex-col gap-1" style={{flex:group.reduce((n,x)=>n+x.count,0)}}>
            {group.map(({count,i})=><button key={i} className="min-h-0 overflow-auto rounded-sm px-2 font-semibold hover:underline"
              style={{flex:count,background:'color-mix(in srgb, '+colors[i]+' 32%, var(--mf-surface))'}}
              onClick={()=>setTopic(topic===i?-1:i)}>{data.topics[i][locale]} · {count}</button>)}
          </div>)}
        </div>
      </Panel>
      <Panel title={t('Programs and episodes','البرامج والحلقات')}>
        <div className="grid gap-4 md:grid-cols-3">{data.programs.map(program=><div key={program.id}>
          <h3 className="mb-2 font-semibold">{program.name[locale]}</h3>
          {data.episodes.filter(e=>e.programId===program.id && (topic<0||topic===e.topic)).map(e=>
            <button key={e.id} className="flex w-full justify-between gap-2 py-1 text-start text-small hover:underline" onClick={()=>setTopic(e.topic)}>
              {e.title[locale]}<strong>{data.sessions.filter(s=>s.episodeId===e.id && stats.days.has(s.date)).length}</strong>
            </button>)}
        </div>)}</div>
      </Panel>
    </>}
  </>
}