import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { field,useLanguage } from '../connect/ProfileForm'
import type { Draft,Evidence } from './types'

export type EditorProps={d:Draft;patch:(change:Partial<Draft>)=>void}
export function Brief({d,patch}:EditorProps){
  const {t}=useLanguage()
  const labels={brief:t('Episode brief','موجز الحلقة'),questions:t('Interview questions','أسئلة المقابلة'),notes:t('Research notes','ملاحظات البحث'),conflicts:t('Conflicting claims and resolution','الادعاءات المتعارضة وكيفية حسمها')}
  const [value,set]=useState('')
  const evidence={value:t('Value','القيمة'),unit:t('Unit','الوحدة'),period:t('Period','الفترة'),scope:t('Population or geography','السكان أو النطاق الجغرافي')}
  const checks=[['pending',t('Unchecked','لم يُراجع')],['verified',t('Manually checked','رُوجع يدويًا')],['disputed',t('Disputed','محل خلاف')]]
  const kinds=[['observed',t('Observed','مرصود')],['estimate',t('Estimate','تقدير')],['prediction',t('Prediction','توقع')]]
  const options=(list:string[][])=>list.map(([v,l])=><option key={v} value={v}>{l}</option>)
  return <div className="grid gap-4">
    <div className="grid gap-3 md:grid-cols-2">{Object.entries(labels).map(([k,label])=><label key={k}>{label}
      <textarea rows={4} className={field} value={d[k as keyof typeof labels]} onChange={e=>patch({[k]:e.target.value})}/>
    </label>)}</div>
    <h3 className="font-semibold">{t('References','المراجع')} · {d.sources.length}</h3>
    {d.sources.map((s,i)=><div className="rounded-sm border border-line p-3" key={s.url}>
      <div className="flex flex-wrap items-center gap-2">
        <a className="min-w-40 flex-1 underline" href={s.url} target="_blank" rel="noreferrer">[{i+1}] {s.title}</a>
        <select className={field+' max-w-44'} value={s.check??'pending'} onChange={e=>patch({sources:d.sources.map(x=>x===s?{...s,check:e.target.value}:x)})}>{options(checks)}</select>
        <Button size="sm" variant="secondary" onClick={()=>patch({brief:d.brief+'\n['+(i+1)+'] '+s.title+' '+s.url})}>{t('Cite','استشهاد')}</Button>
      </div>
      <details><summary>{s.paper?'OpenAlex':'Tavily'} · {s.date}</summary><p dir="auto" className="max-h-52 overflow-auto">{s.paper?.authors} {s.content}</p></details>
    </div>)}
    <h3 className="font-semibold">{t('Numerical evidence','الأدلة الرقمية')}</h3>
    {d.numbers.map((n,i)=><div key={i} className="flex flex-wrap items-center gap-2 rounded-sm bg-elevated p-3">
      <a href={n.url} target="_blank" rel="noreferrer" className="underline">{n.value} {n.unit} · {n.period} · {n.scope} · {kinds.find(k=>k[0]===n.kind)?.[1]}</a>
      <select className={field+' max-w-44'} value={n.check} onChange={e=>patch({numbers:d.numbers.map(x=>x===n?{...x,check:e.target.value}:x)})}>{options(checks)}</select>
      <Button size="sm" variant="ghost" onClick={()=>patch({numbers:d.numbers.filter(x=>x!==n)})}>{t('Remove','حذف')}</Button>
    </div>)}
    {d.sources.length?<form className="grid gap-2 md:grid-cols-4" onSubmit={e=>{
      e.preventDefault()
      const item=Object.fromEntries(new FormData(e.currentTarget)) as unknown as Evidence
      patch({numbers:[...d.numbers,{...item,check:'pending'}]})
      e.currentTarget.reset();set('')
    }}>
      {Object.entries(evidence).map(([key,label])=><label key={key}>{label}<input className={field} name={key} required pattern=".*\S.*" type={key==='value'?'number':'text'} step="any"/></label>)}
      <select className={field} name="kind">{options(kinds)}</select>
      <select className={field+' md:col-span-2'} name="url" required value={value} onChange={e=>set(e.target.value)}><option value="">{t('Original source','المصدر الأصلي')}</option>
        {d.sources.map(s=><option key={s.url} value={s.url}>{s.title}</option>)}</select>
      <Button type="submit">{t('Add to brief','إضافة للموجز')}</Button>
    </form>:t('Save a source before recording evidence.','احفظ مصدرًا قبل إدخال الدليل.')}
  </div>
}