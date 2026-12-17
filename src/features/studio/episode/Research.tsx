import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { field,useLanguage } from '../connect/ProfileForm'
import type { Paper,Finding,Source } from './types'
import { Network,unique } from './Network'
import snapshot from './snapshot.json'

export function Research({workspace,save,sources}:{workspace:string;save:(s:Source)=>void;sources:Source[]}){
  const {t}=useLanguage()
  const [papers,set]=useState<Paper[]>(snapshot)
  const [web,setWeb]=useState<Finding[]>([])
  const [mode,switchMode]=useState('papers')
  const [scope,choose]=useState('')
  const [query,write]=useState('')
  const [selected,pick]=useState('')
  const [list,toggle]=useState(false)
  const [term,filter]=useState('')
  const [year,min]=useState('')
  const [topic,select]=useState('')
  const [oa,open]=useState(false)
  const [status,notify]=useState('')
  const [busy,wait]=useState(false)
  const [origin,mark]=useState<Record<string,string>>({papers:'offline'})
  const [attempted,attempt]=useState(false)
  const shown=papers.filter(p=>(!oa||p.oa)&&p.year>=Number(year)&&(!topic||topic===p.topic)&&
    [p.title,p.authors,p.doi,p.topic].join(' ').toLowerCase().includes(term.toLowerCase()))
  const p=shown.find(x=>x.id===selected)??shown[0]
  const reset=()=>{filter('');min('');select('');open(false)}
  async function run(action:string,q:string){
    if(!q.trim()||busy)return
    wait(true);notify('')
    try{
      const response=await fetch('/api/research',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({workspace,mode:action,q:q.trim(),scope:mode==='web'?scope:''})})
      if(!response.ok){
        notify(response.status===429?t('Quota reached','بلغت حد الاستخدام'):t('Provider unavailable. Try the offline map.','تعذر الوصول للمزوّد. جرّب الخريطة المحفوظة.'))
        return
      }
      const {items,cached,time}=await response.json()
      if(action==='extract'){
        if(!items.length){notify(t('No text returned','لم يُسترجع نص'));return}
        setWeb(web.map(x=>x.url===q?{...x,content:items[0].content}:x))
      }else if(action==='web'){setWeb(items);attempt(true)}
      else {
        reset()
        set(unique(action==='expand'?[...items,...papers]:items))
        pick(items[0]?.id??'')
      }
      mark({...origin,[mode]:(cached?t('Cached','نتائج محفوظة'):t('Live','نتائج مباشرة'))+' · '+new Date(time).toLocaleString()+
        (action==='expand'||action==='extract'?t(' · merged with prior results',' · مدمجة مع النتائج السابقة'):'')})
    }catch{notify(t('Connection unavailable','تعذر الاتصال'))}finally{wait(false)}
  }
  const offline=()=>{switchMode('papers');reset();pick('');set(snapshot);mark({...origin,papers:'offline'});notify('');toggle(false)}
  const saveButton=(s:Source)=><Button size="sm" disabled={sources.some(x=>x.url===s.url||!!s.paper&&x.paper?.id===s.paper.id)} onClick={()=>save(s)}>
    {sources.some(x=>x.url===s.url)?t('Saved','محفوظ'):t('Save to brief','حفظ في الموجز')}</Button>
  return <div className="grid min-w-0 gap-3">
    <div className="flex flex-wrap gap-2">
      {['papers','web'].map(m=><Button key={m} size="sm" disabled={busy} variant={mode===m?'primary':'secondary'} onClick={()=>{switchMode(m);notify('')}}>
        {m==='papers'?'OpenAlex':'Tavily'}</Button>)}
      <Button size="sm" disabled={busy} variant="ghost" onClick={offline}>{t('Offline map','الخريطة المحفوظة')}</Button>
    </div>
    <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();void run(mode,query)}}>
      <input className={field+' flex-1 min-w-40'} aria-label={t('Research query','عبارة البحث')} placeholder={mode==='papers'?t('Keywords, title, topic or DOI','كلمات أو عنوان أو موضوع أو DOI'):t('Search public sources','بحث في المصادر العامة')} value={query} onChange={e=>write(e.target.value)} required maxLength={300}/>
      {mode==='web'&&<select className={field+' max-w-52'} value={scope} onChange={e=>choose(e.target.value)}>
        <option value="">{t('All sources','كل المصادر')}</option><option value="government">{t('Government','جهات حكومية')}</option>
        <option value="institutions">{t('Institutional reports','تقارير مؤسسية')}</option><option value="articles">{t('Articles','مقالات')}</option>
      </select>}
      <Button type="submit" disabled={busy}>{t('Search live','بحث مباشر')}</Button>
    </form>
    <p role="status" className="text-small text-ink-muted">{busy?t('Searching…','جارٍ البحث…'):status} {origin[mode]==='offline'?t('Cached OpenAlex · Deep learning','بيانات OpenAlex محفوظة · التعلم العميق'):origin[mode]}</p>
    {mode==='web'?<>
      <p>{t('Unverified excerpts. Check the original before use.','مقتطفات غير متحقق منها. راجع الأصل قبل الاستخدام.')}</p>
      {attempted&&!web.length&&t('No matches','لا توجد نتائج')}
      {web.map(x=><article key={x.url} className="grid gap-2 rounded-md border border-line p-3">
        <a href={x.url} target="_blank" rel="noreferrer" className="font-semibold underline">{x.title}</a>
        <p className="break-all text-caption">{x.url} · {x.date}</p>
        <p className="max-h-48 overflow-auto whitespace-pre-wrap text-small">{x.content}</p>
        <div className="flex gap-2">{saveButton(x)}<Button size="sm" disabled={busy} variant="secondary" onClick={()=>run('extract',x.url)}>{t('Extract text','استخراج النص')}</Button></div>
      </article>)}
    </>:<>
      <div className="flex flex-wrap items-center gap-2 text-small">
        <input className={field+' max-w-44'} placeholder={t('Filter results','تصفية النتائج')} value={term} onChange={e=>filter(e.target.value)}/>
        <input type="number" className={field+' max-w-28'} placeholder={t('Since','من سنة')} value={year} onChange={e=>min(e.target.value)}/>
        <select className={field+' max-w-48'} value={topic} onChange={e=>select(e.target.value)}><option value="">{t('All topics','كل المواضيع')}</option>
          {[...new Set(papers.map(x=>x.topic))].map(x=><option key={x}>{x}</option>)}</select>
        <label><input type="checkbox" checked={oa} onChange={e=>open(e.target.checked)}/> {t('Open access','وصول مفتوح')}</label>
        <Button size="sm" variant="secondary" onClick={()=>toggle(!list)}>{list?t('Map','خريطة'):t('List','قائمة')} · {shown.length}</Button>
      </div>
      {!p?<p>{t('No matches','لا توجد نتائج')}</p>:<div className="grid min-w-0 items-start gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
        {list?<div className="grid max-h-[32rem] overflow-auto">{shown.map(x=><button key={x.id} className="border-b border-line p-3 text-start hover:bg-elevated aria-pressed:bg-accent-soft" aria-pressed={x.id===p.id} onClick={()=>pick(x.id)}>{x.year} · {x.title}</button>)}</div>:<Network papers={shown} current={p.id} pick={pick}/>}
        <aside className="grid gap-3 rounded-md border border-line p-4 text-small [overflow-wrap:anywhere]">
          <h3 dir="auto" className="text-h4 font-semibold">{p.title}</h3>
          <p>{p.year||'—'} · {p.citations} {t('citations','استشهادًا')} · {p.oa?t('Open access','وصول مفتوح'):t('Restricted','مقيّد')}</p>
          <p className="max-h-20 overflow-auto">{p.authors}</p>
          <p>{p.topic}</p>
          <a href={p.url} target="_blank" rel="noreferrer" className="text-accent-ink underline">{p.doi||t('Open source','فتح المصدر')}</a>
          <p dir="auto" className="max-h-48 overflow-auto">{p.abstract||t('Abstract unavailable','الملخص غير متاح')}</p>
          <Button disabled={busy} variant="secondary" size="sm" onClick={()=>run('expand',p.id)}>{t('Expand connections','توسيع الروابط')}</Button>
          {saveButton({title:p.title,url:p.url,date:String(p.year),content:p.abstract,paper:p})}
        </aside>
      </div>}
    </>}
  </div>
}