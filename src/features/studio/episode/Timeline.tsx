import {useEffect,useRef,useState} from 'react'
import {Button} from '@/components/ui/Button'
import {field,useLanguage} from '../connect/ProfileForm'
import type {EditorProps} from './Brief'
import type {Segment} from './types'
import {validGraph} from './storage'

export function Player({blob,onDuration,onTime}:{blob:Blob;onDuration?:(n:number)=>void;onTime?:(n:number)=>void}){
  const [url,set]=useState('')
  const ref=useRef<HTMLVideoElement>(null)
  useEffect(()=>{
    const src=URL.createObjectURL(blob)
    set(src)
    return ()=>URL.revokeObjectURL(src)
  },[blob])
  return <video ref={ref} controls preload="metadata" src={url||undefined} className={blob.type.startsWith('audio')?'h-16 w-full':'max-h-80 w-full'}
    onLoadedMetadata={e=>onDuration?.(e.currentTarget.duration)} onTimeUpdate={e=>onTime?.(Math.round(e.currentTarget.currentTime*100)/100)}/>
}

export function Timeline({d,patch,time,duration}:EditorProps&{time:number;duration:number}){
  const {t}=useLanguage()
  const rows=d.segments
  const [selected,pick]=useState('')
  const s=rows.find(x=>x.id===selected)??rows[0]
  const update=(change:Partial<Segment>)=>patch({segments:rows.map(x=>x===s?{...x,...change}:x)})
  const node=(id:string)=>rows.findIndex(x=>x.id===id)
  function add(){
    const id=crypto.randomUUID(),last=rows.at(-1)
    const start=Math.max(last?.end??0,time)
    const next={id,start,end:Math.min(duration||start+10,start+10),text:'',concept:'',url:'',relation:'',branch:'',anchor:'',next:''}
    patch({segments:[...rows.map(x=>x===last&&!x.next?{...x,next:id}:x),next]})
    pick(id)
  }
  const labels={next:t('Default route','المسار الافتراضي'),branch:t('Optional branch','فرع اختياري'),anchor:t('Return after branch','عودة بعد الفرع'),relation:t('Related concept','مفهوم مرتبط')}
  return <div className="grid min-w-0 gap-3">
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm" onClick={add}>{t('Add segment','إضافة مقطع')}</Button>
      {time}s / {duration.toFixed(1)}s
      {validGraph(rows,duration)?t('Valid paths','مسارات صالحة'):t('Complete the transcript and concepts. Use non-overlapping times, forward paths and a return after each branch.','أكمل النص والمفاهيم. اضبط أوقاتًا غير متداخلة ومسارات للأمام وعودة بعد كل فرع.')}
    </div>
    {s&&<>
      <div className="overflow-auto rounded-md bg-canvas" dir="ltr">
        <svg width={Math.max(360,rows.length*126)} height="160">
          {rows.map((x,i)=>(['next','branch','anchor','relation'] as const).map((key,k)=>{
            const j=node(x[key])
            if(j<0)return null
            const a=66+i*126,b=66+j*126
            return <path key={x.id+key} d={'M'+a+' 80 Q'+(a+b)/2+' '+[80,-50,212,5][k]+' '+b+' 80'} fill="none" strokeWidth="3"
              stroke={['var(--periwinkle)','var(--violet)','var(--peach)','var(--turquoise)'][k]} strokeDasharray={k>1?'5 4':undefined}/>
          }))}
          {rows.map((x,i)=><g key={x.id} transform={'translate('+(66+i*126)+' 80)'} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter')pick(x.id)}} onClick={()=>pick(x.id)} className="cursor-pointer">
            <rect x="-47" y="-18" width="94" height="36" rx="12" fill={x===s?'var(--mf-accent-soft)':'var(--mf-surface)'} stroke={x===s?'var(--mf-accent)':'var(--mf-line-strong)'}/>
            <text textAnchor="middle" y="4" fill="var(--mf-ink)" fontSize={12}>{i+1} · {x.concept.slice(0,10)||x.start+'s'}</text>
          </g>)}
        </svg>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {(['start','end'] as const).map(key=><label key={key}>{key==='start'?t('Start (s)','البداية بالثواني'):t('End (s)','النهاية بالثواني')}
          <div className="flex gap-1"><input className={field} type="number" step="0.01" min={0} value={s[key]} onChange={e=>update({[key]:+e.target.value})}/>
          <Button size="sm" variant="ghost" onClick={()=>update({[key]:time})}>{t('Playhead','موضع التشغيل')}</Button></div></label>)}
        <label>{t('Manual transcript','النص اليدوي')}<textarea className={field} value={s.text} onChange={e=>update({text:e.target.value})}/></label>
        <label>{t('Knowledge concept','المفهوم المعرفي')}<input className={field} value={s.concept} onChange={e=>update({concept:e.target.value})}/></label>
        {(Object.keys(labels) as (keyof typeof labels)[]).map(key=><label key={key}>{labels[key]}
          <select className={field} value={s[key]} onChange={e=>update({[key]:e.target.value})}>
            <option value="">{key==='next'?t('End','نهاية'):'—'}</option>
            {rows.map((x,i)=>x!==s&&<option key={x.id} value={x.id}>{i+1} · {x.concept}</option>)}
          </select></label>)}
        <select className={field} value={s.url} onChange={e=>update({url:e.target.value})}><option value="">{t('Reference','المرجع')}</option>
          {d.sources.map(x=><option key={x.url} value={x.url}>{x.title}</option>)}</select>
        <Button variant="ghost" onClick={()=>patch({segments:rows.filter(x=>x!==s).map(x=>({...x,...Object.fromEntries(Object.keys(labels).filter(k=>x[k as keyof typeof labels]===s.id).map(k=>[k,'']))}))})}>{t('Delete segment','حذف المقطع')}</Button>
      </div>
    </>}
  </div>
}