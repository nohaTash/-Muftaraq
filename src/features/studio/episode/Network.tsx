import { useRef,useState } from 'react'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '../connect/ProfileForm'
import type { Paper } from './types'

export function unique(papers:Paper[]) {
  const ids=new Set<string>()
  return papers.filter(p=>{
    const doi=p.doi.toLowerCase().replace(/^https?:\/\/(dx\.)?doi.org\//,'')
    if(ids.has(p.id)||(doi && ids.has(doi)))return false
    ids.add(p.id)
    if(doi)ids.add(doi)
    return true
  })
}
type Point={x:number;y:number}
export function Network({papers,current,pick}:{papers:Paper[];current:string;pick:(id:string)=>void}){
  const {t}=useLanguage()
  const [scale,zoom]=useState(1)
  const [pan,move]=useState({x:0,y:0})
  const [offsets,set]=useState<Record<string,Point>>({})
  const drag=useRef<{id:string;point:Point;start:Point}|null>(null)
  const palette=['--violet','--periwinkle','--turquoise','--peach','--mf-brand-rose','--mf-brand-blue']
  const topics=[...new Set(papers.map(p=>p.topic))]
  const nodes=papers.map((p,i)=>{
    const ring=i===0?0:i<=8?1:2+Math.floor((i-9)/16)
    const theta=(i-1)*2*Math.PI/(ring===1?8:16)+ring*.18
    const point=offsets[p.id]??{x:330+ring*134*Math.cos(theta),y:238+ring*95*Math.sin(theta)}
    return {...p,...point,r:10+Math.log10(1+p.citations)*3.2,color:'var('+palette[topics.indexOf(p.topic)%6]+')'}
  })
  function locate(e:React.PointerEvent<SVGSVGElement>){
    return new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse())
  }
  const change=(n:number)=>zoom(s=>Math.min(4,Math.max(.2,s*n)))
  return <div className="rounded-md border border-line bg-canvas p-2">
    <div className="flex flex-wrap items-center gap-2 text-caption">
      <Button size="sm" variant="secondary" onClick={()=>change(1.25)}>+</Button>
      <Button size="sm" variant="secondary" onClick={()=>change(.8)}>−</Button>
      <Button size="sm" variant="ghost" onClick={()=>{zoom(1);move({x:0,y:0});set({})}}>{t('Reset','إعادة ضبط')}</Button>
      {t('→ cites · – – related · size by citations','السهم للاستشهاد · المتقطع للصلة · الحجم بعدد الاستشهادات')}
    </div>
    <svg viewBox="0 0 660 476" style={{direction:"ltr"}} className="w-full touch-none select-none cursor-grab"
      onPointerDown={e=>{
        const id=(e.target as Element).closest('[data-paper]')?.getAttribute('data-paper')??''
        const point=nodes.find(p=>p.id===id)??pan
        drag.current={id,point,start:locate(e)}
        if(id)pick(id)
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={e=>{
        const d=drag.current
        if(!d)return
        const pos=locate(e),k=d.id?scale:1
        const next={x:d.point.x+(pos.x-d.start.x)/k,y:d.point.y+(pos.y-d.start.y)/k}
        if(d.id)set(old=>({...old,[d.id]:next}))
        else move(next)
      }} onLostPointerCapture={()=>drag.current=null} onPointerUp={()=>drag.current=null}>
      <defs><marker id="cite" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--mf-ink-muted)"/></marker></defs>
      <g transform={'translate('+(330+pan.x)+' '+(238+pan.y)+') scale('+scale+') translate(-330 -238)'}>
        {nodes.flatMap(a=>nodes.map(b=>{
          const cites=a.refs.includes(b.id)
          if(a===b||(!cites&&(!a.related.includes(b.id)||b.refs.includes(a.id))))return null
          const d=Math.hypot(b.x-a.x,b.y-a.y)||1
          const hot=a.id===current||b.id===current
          return <line key={a.id+b.id} x1={a.x} y1={a.y} x2={b.x-(b.x-a.x)*(b.r+4)/d} y2={b.y-(b.y-a.y)*(b.r+4)/d}
            stroke={hot?'var(--mf-ink-muted)':'var(--mf-line-strong)'} opacity={hot?.9:.4} strokeWidth={hot?1.7:1}
            markerEnd={cites?'url(#cite)':undefined} strokeDasharray={cites?undefined:'5 5'}/>
        }))}
        {nodes.map(p=><g key={p.id} data-paper={p.id} transform={'translate('+p.x+' '+p.y+')'} className="cursor-pointer" role="button" tabIndex={0}
          aria-label={p.title} onKeyDown={e=>{if(e.key==='Enter')pick(p.id)}} onClick={()=>pick(p.id)}>
          <title>{p.title+' · '+p.topic}</title>
          {current===p.id&&<circle r={p.r+6} fill="none" stroke="var(--mf-ink)" strokeWidth="2"/>}
          <circle r={p.r} fill={p.color} stroke="var(--mf-surface)" strokeWidth="2"/>
          <text textAnchor="middle" y={4} fontSize="11" fontWeight="700" fill="#10162c">{p.year||'–'}</text>
          <text textAnchor="middle" y={p.r+16} fontSize="11" fill="var(--mf-ink)" stroke="var(--mf-canvas)" strokeWidth="3" paintOrder="stroke">{p.title.slice(0,17)}{p.title.length>17?'…':''}</text>
        </g>)}
      </g>
    </svg>
    <div className="flex flex-wrap gap-2 text-caption">{topics.map((name,i)=><span key={name}><span style={{color:'var('+palette[i%6]+')'}}>● </span>{name}</span>)}</div>
  </div>
}