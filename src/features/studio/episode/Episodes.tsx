import {useEffect,useState,type ReactNode} from 'react'
import {Link} from 'react-router'
import {ChevronDown} from 'lucide-react'
import {useLocation,useNavigate,useSearchParams} from 'react-router'
import {Button,ButtonLink} from '@/components/ui/Button'
import {useStudioLocation} from '@/layouts/studio/useStudioLocation'
import {usePreferences} from '@/stores/preferencesStore'
import {useT} from '@/hooks/useT'
import {paths} from '@/routes/paths'
import {DEMO_WORKSPACE_ID} from '@/data/seed/studioDemo'
import {studioProjectRepository} from '@/services/repositories/studioProjectRepository'
import {studioMediaRepository} from '@/services/repositories/studioMediaRepository'
import type {StudioProject,CreateStudioProject} from '@/types/studio'
import type {StudioMediaAsset} from '@/types/studioMedia'
import {field,useLanguage} from '../connect/ProfileForm'
import {areas,readDirectory} from '../connect/directory'
import {loadDemo,summarize,type Dataset} from '../intelligence/model'
import {MediaLibrary} from '../mediaLibrary/MediaLibrary'
import {useStudioProjects} from '../production/useStudioProjects'
import {productionStageLabels} from '../production/productionStages'
import {ProductionBoard} from '../production/ProductionBoard'
import {ProjectFormDialog} from '../production/ProjectFormDialog'
import {useStudioMediaAssets} from '../mediaLibrary/useStudioMediaAssets'
import {MediaAssetFormDialog} from '../mediaLibrary/MediaAssetFormDialog'
import {Research} from './Research'
import {Brief} from './Brief'
import {Timeline,Player} from './Timeline'
import {empty,type Draft} from './types'
import {historyFor,original,publish,ready,type Publication} from './storage'

const base=(w:string)=>paths.studio.section(w,'production')
const draftKey=(w:string,id:string)=>'studio:episode:'+w+':'+id
function read(key:string):Draft{
  return {...empty,...JSON.parse(localStorage.getItem(key)??'{}')}
}
export function Episodes({library}:{library?:boolean}){
  const {workspaceId,section}=useStudioLocation()
  const [params]=useSearchParams()
  const lang=params.get('lang')
  useEffect(()=>{if(lang==='ar'||lang==='en')usePreferences.getState().setLocale(lang)},[lang])
  return <Index key={workspaceId} w={workspaceId} library={section==='content'&&!!library}/>
}

function Index({w,library}:{w:string;library:boolean}){
  const {t,locale}=useLanguage()
  const tr=useT()
  const {projects,loading,error,reload}=useStudioProjects(w)
  const media=useStudioMediaAssets(w)
  const [params]=useSearchParams()
  const navigate=useNavigate()
  const [query,search]=useState('')
  const [stage,filter]=useState('')
  const [dialog,edit]=useState<StudioProject|null|undefined>(params.get('new')==='1'?null:undefined)
  useEffect(()=>{
    if(params.get('new')!=='1')return
    const next=new URLSearchParams(params)
    next.delete('new')
    navigate({search:next.toString()},{replace:true})
  },[navigate,params])
  const scratchKey=draftKey(w,'research-inbox')
  const [scratch,setScratch]=useState(()=>read(scratchKey))
  const [notice,setNotice]=useState('')
  const begin=()=>{select('');edit(null)}
  useEffect(()=>{
    const refresh=()=>{void media.reload();show(undefined);select('')}
    window.addEventListener('studio-media-change',refresh)
    return ()=>window.removeEventListener('studio-media-change',refresh)
  },[media.reload])
  const [preview,show]=useState<Blob>()
  const [asset,select]=useState('')
  const [demo]=useState(()=>w===DEMO_WORKSPACE_ID?loadDemo(w):null)
  const selected=params.has('episode')?projects.find(p=>p.id===params.get('episode')):projects[0]
  const researching=!library&&(params.get('topic')==='new'||!projects.length)
  const [board,refresh]=useState(0)
  const open=(id:string)=>base(w)+'?episode='+encodeURIComponent(id)
  const save=async(input:CreateStudioProject)=>{
    const from=asset?media.assets.find(a=>a.id===asset):null
    if(from)input={...input,description:input.description||from.description}
    const p=dialog?await studioProjectRepository.update(w,dialog.id,input):await studioProjectRepository.create(w,input)
    if(!dialog&&researching&&scratch.sources.length){
      try{
        localStorage.setItem(draftKey(w,p.id),JSON.stringify(scratch))
        localStorage.removeItem(scratchKey)
        setScratch(empty)
      }catch{
        setNotice(t('Project saved. Sources remain in the research inbox.','حُفظ المشروع وبقيت المراجع في البحث الجديد.'))
      }
    }
    if(!dialog&&asset){
      const m=media.assets.find(x=>x.id===asset)
      try{if(m)localStorage.setItem(draftKey(w,p.id),JSON.stringify({...empty,media:m.id,rights:m.sourceRights}))}catch{navigate(open(p.id)+'&mediaError=1');return}
    }
    await reload();refresh(n=>n+1)
    if(!dialog)navigate(open(p.id),{replace:params.has('new')})
  }
  const match=(str:string)=>str.toLowerCase().includes(query.trim().toLowerCase())
  const shown=projects.filter(p=>{
    const d=read(draftKey(w,p.id))
    const m=media.assets.find(a=>a.id===d.media)
    return (!stage||stage===p.stage)&&match([p.title,p.description,d.topic,m?.category,m?.tags.join(' ')].join(' '))
  })
  const [problem,fail]=useState(false)
  return <div className="grid min-w-0 gap-4">
    <header className="flex flex-wrap items-center gap-3">
      <h1 className="me-auto text-h3 font-semibold">{tr(library?'nav.studio.library':'nav.studio.preparation')}</h1>
      {!library&&projects.length>0&&<select className={field+' max-w-64'} aria-label={t('Episode','الحلقة')} value={researching?'':selected?.id??''} onChange={e=>navigate(open(e.target.value))}>
        {(researching||!selected)&&<option value="" disabled>{t('Choose an episode','اختر حلقة')}</option>}
        {projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select>}
      {!library&&<ButtonLink variant="secondary" to={paths.studio.section(w,'research')+'?topic=new'}>{t('New research topic','موضوع بحث جديد')}</ButtonLink>}
      <Button onClick={begin}>{t('New episode','حلقة جديدة')}</Button>
    </header>
    {notice&&<p role="alert">{notice}</p>}
    {params.has('mediaError')&&<p role="alert">{t('Project saved. Attach the recording again.','حُفظ المشروع. أعد ربط التسجيل.')}</p>}
    {(error||media.error)&&<Button onClick={()=>{void reload();void media.reload()}}>{t('Retry loading','إعادة التحميل')}</Button>}
    {loading&&!projects.length?<p>{tr('state.loading')}</p>:library?<>
      {/* 1) Episodes you are preparing → open one to continue. */}
      <section aria-labelledby="library-projects" className="grid gap-3">
        <div>
          <h2 id="library-projects" className="text-h4 font-semibold">{t('Episodes in preparation','حلقاتك قيد التجهيز')} · {projects.length}</h2>
          <p className="text-small text-ink-muted">{t('Pick an episode to continue preparing it, step by step.','اختر حلقة عشان تكمّل تجهيزها خطوة بخطوة.')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input className={field+' flex-1 min-w-48'} type="search" placeholder={t('Episode, topic, category, #tag','حلقة، موضوع، فئة، #وسم')} value={query} onChange={e=>search(e.target.value.replace(/^#/,''))}/>
          <select className={field+' max-w-48'} aria-label={t('Stage','المرحلة')} value={stage} onChange={e=>filter(e.target.value)}>
            <option value="">{t('All stages','كل المراحل')}</option>
            {Object.entries(productionStageLabels).map(([id,key])=><option key={id} value={id}>{tr(key)}</option>)}
          </select>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shown.map(p=><article className="grid content-between gap-2 rounded-md border border-line bg-surface p-4 shadow-sm" key={p.id}>
            <span className="w-fit rounded-full bg-accent-soft px-2.5 py-0.5 text-caption font-semibold text-accent-ink">{tr(productionStageLabels[p.stage])}</span>
            <h3 className="font-semibold">{p.title}</h3><p className="line-clamp-2 text-small text-ink-muted">{p.description}</p>
            <div className="flex gap-2"><ButtonLink size="sm" to={open(p.id)}>{t('Continue preparing','كمّل التجهيز')}</ButtonLink><Button variant="ghost" size="sm" onClick={()=>edit(p)}>{t('Edit','تعديل')}</Button></div>
          </article>)}
        </div>
        {!shown.length&&<p className="rounded-sm bg-elevated p-3 text-small text-ink-muted">{projects.length?t('No matching projects','لا توجد مشاريع مطابقة'):t('No episodes yet. Start with "New episode".','ما فيه حلقات للحين. ابدأ بزر «حلقة جديدة».')}</p>}
      </section>
      {/* 2) Episodes already published (fictional demo): what each relied on and how it did. */}
      {demo&&!stage&&<details className="rounded-md border border-line bg-surface p-4" open={!projects.length}><summary className="cursor-pointer font-semibold">{t('Published episodes','حلقاتك المنشورة')} · 12 <span className="text-small font-normal text-ink-muted">({tr('studio.demoFictional')}) · {t('select one to see its details','اختر حلقة لتشوف تفاصيلها')}</span></summary>
        <PublishedEpisodes w={w} data={demo} filter={x=>match(x.title[locale]+demo.topics[x.topic][locale])} startFrom={async x=>{
          const prior=projects.find(p=>p.description.includes('['+x.id+']'))
          if(prior){navigate(open(prior.id));return}
          try{
            const p=await studioProjectRepository.create(w,{title:x.title[locale],description:demo.topics[x.topic][locale]+' ['+x.id+']',priority:'normal',dueDate:null})
            localStorage.setItem(draftKey(w,p.id),JSON.stringify({...empty,topic:String(x.topic)}))
            navigate(open(p.id))
          }catch{fail(true)}
        }}/>
      </details>}
      {problem&&<p role="alert">{t('Local storage unavailable','تعذر التخزين المحلي')}</p>}
    </>:researching?<section className="grid min-w-0 gap-3 rounded-md border border-line bg-surface p-4">
      <h2 className="text-h4 font-semibold">{t('New research topic','موضوع بحث جديد')}</h2>
      <p className="text-small text-ink-muted">{t('Search immediately. Saved references will accompany the episode you create here.','ابدأ البحث مباشرة. ستنتقل المراجع المحفوظة إلى الحلقة التي تنشئها هنا.')}</p>
      <Research workspace={w} sources={scratch.sources} save={source=>{
        const next={...scratch,sources:[...scratch.sources,source]}
        try{localStorage.setItem(scratchKey,JSON.stringify(next));setScratch(next);setNotice('')}
        catch{setNotice(t('Could not save reference. Check browser storage.','تعذر حفظ المرجع. تحقق من التخزين المحلي.'))}
      }}/>
      {scratch.sources.length>0&&<>
        {scratch.sources.map(x=><p key={x.url}>{x.title}</p>)}
        <Button onClick={begin}>{t('Create episode with references','إنشاء حلقة بالمراجع')} · {scratch.sources.length}</Button>
      </>}
    </section>:selected?<Detail key={selected.id} p={selected} assets={media.assets} reload={media.reload} edit={()=>edit(selected)}/>:
      <ButtonLink to={paths.studio.section(w,'content')} variant="secondary">{t('Choose an episode from the library','اختر حلقة من المكتبة')}</ButtonLink>}
    {/* Audio and video files: one library shared by every episode (step 3 picks from it). */}
    {!library&&<details className="rounded-md border border-line bg-surface p-4">
      <summary className="cursor-pointer font-semibold"><span>{t('Shared media library','مكتبة الوسائط المشتركة')}</span> <span className="text-small font-normal text-ink-muted">· {media.assets.length} {t('files, shared by all your episodes','ملف، مشتركة بين كل حلقاتك')}</span></summary>
      <div className="mt-4 grid gap-4">
        <MediaLibrary/>
        {media.assets.length>0&&<div className="grid gap-2 rounded-md border border-line p-4">
          <h3 className="font-semibold">{t('Start an episode from a recording','ابدأ حلقة من تسجيل عندك')}</h3>
          <select className={field} aria-label={t('Preview a recording','معاينة تسجيل')} value={asset} onChange={async e=>{
            const id=e.target.value;select(id);show(undefined)
            if(id)try{show(await studioMediaRepository.getFile(w,id))}catch{fail(true)}
          }}><option value="">{t('Preview a recording','معاينة تسجيل')}</option>{media.assets.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select>
          {preview&&<><Player blob={preview}/><Button onClick={()=>edit(null)}>{t('Create episode from recording','إنشاء حلقة من التسجيل')}</Button></>}
        </div>}
      </div>
    </details>}
    {!library&&<details className="rounded-md border border-line bg-surface p-4" onToggle={e=>{if(!e.currentTarget.open)void reload()}}><summary className="cursor-pointer font-semibold"><span>{tr('nav.studio.production')}</span> <span className="text-small font-normal text-ink-muted">· {t('all your episodes by stage','كل حلقاتك حسب المرحلة')}</span></summary>
      <ProductionBoard key={board} workspaceId={w} onCreate={begin}/></details>}
    <ProjectFormDialog open={dialog!==undefined} project={dialog??undefined} onClose={()=>edit(undefined)} onSave={save}/>
  </div>
}
function Detail({p,assets,reload,edit}:{p:StudioProject;assets:StudioMediaAsset[];reload:()=>Promise<void>;edit:()=>void}){
  const {t,locale}=useLanguage()
  const w=p.workspaceId,key=draftKey(w,p.id)
  const [d,set]=useState(()=>{
    const draft=read(key)
    if(w===DEMO_WORKSPACE_ID&&p.opportunityId&&!draft.topic){
      const data=loadDemo(w)
      const idea=data.opportunities.find(i=>i.id===p.opportunityId)
      const gap=data.gaps.find(g=>g.id===idea?.gapId)
      if(gap)draft.topic=String(gap.topic)
    }
    return draft
  })
  const [blob,file]=useState<Blob>()
  const [time,seek]=useState(0)
  const [duration,length]=useState(0)
  const [failed,fail]=useState(false)
  const [upload,dialog]=useState(false)
  const [approved,approve]=useState('')
  const [versions,history]=useState<Publication[]>([])
  const [busy,wait]=useState(false)
  const [params]=useSearchParams()
  const path=useLocation().pathname
  const [directory,setDirectory]=useState(()=>readDirectory(w))
  useEffect(()=>{
    const sync=()=>setDirectory(readDirectory(w))
    window.addEventListener('storage',sync)
    return ()=>window.removeEventListener('storage',sync)
  },[w])
  const guests=directory.profiles.filter(x=>directory.links.some(l=>l.guest===x.id&&l.project===p.id))
  const signature=JSON.stringify({d,p,guests:guests.map(g=>g.portal?{id:g.id}:g)})
  const item=assets.find(a=>a.id===d.media)
  function patch(change:Partial<Draft>){
    const next={...d,...change}
    try{localStorage.setItem(key,JSON.stringify(next));set(next);approve('');fail(false)}catch{fail(true)}
  }
  useEffect(()=>{
    let live=true
    historyFor(key).then(list=>{if(live)history(list)}).catch(()=>fail(true))
    return ()=>{live=false}
  },[key])
  useEffect(()=>{
    let live=true
    file(undefined);length(0);seek(0)
    if(d.media)void (async()=>{
      const id=key+':'+d.media
      const existing=await original(id)
      const source=existing??await original(id,await studioMediaRepository.getFile(w,d.media))
      if(live)file(source)
    })().catch(()=>fail(true))
    return ()=>{live=false}
  },[key,d.media,w])
  const editor=path.endsWith('branches')||params.get('tab')==='knowledge'
  const review=['review','publishing'].includes(params.get('tab')??'')
  const canPublish=ready(d,duration)&&!!blob&&approved===signature&&!failed&&!busy&&!versions.some(v=>v.signature===signature)
  async function release(){
    if(!canPublish||!blob)return
    wait(true)
    try{
      const version={key,id:crypto.randomUUID(),date:new Date().toISOString(),project:p,draft:d,signature,guests:guests.filter(g=>!g.portal),approved:true,original:blob}
      await publish(version,duration);history([...versions,version]);approve('')
    }catch{fail(true)}finally{wait(false)}
  }
  const published=versions.some(v=>v.signature===signature)
  // Where this episode stands: one flag per step, shown on the progress strip and each step.
  const done=[d.sources.length>0, !!(d.objective.trim()&&d.brief.trim()), !!d.media, versions.length>0]
  const steps=[
    t('Research and sources','البحث والمصادر'),
    t('Brief and questions','الموجز والأسئلة'),
    t('Recording and segments','التسجيل والمقاطع'),
    t('Review and publish','المراجعة والنشر'),
  ]
  return <>
    <div className="studio-context grid gap-3 rounded-md border border-line p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="me-auto text-h3 font-semibold">{p.title}</h2>
        <span className={'rounded-full border px-3 py-1 text-caption font-semibold '+(published?'border-success/40 bg-success/10 text-success-ink':'border-line bg-surface text-ink-muted')}>{published?t('Published locally','منشورة محليًا'):t('Local draft','مسودة محلية')}</span>
        <Button variant="secondary" size="sm" onClick={edit}>{t('Edit title and description','تعديل العنوان والوصف')}</Button>
      </div>
      {p.description&&<p className="whitespace-pre-line text-small text-ink-muted">{p.description}</p>}
      <div className="grid items-end gap-2 md:grid-cols-[1fr_2fr]">
        <label>{t('Topic','الموضوع')}<select className={field} value={d.topic} onChange={e=>patch({topic:e.target.value})}>
          <option value="">{t('Choose topic','اختر موضوعًا')}</option>{areas.map((a,i)=><option key={i} value={i}>{a[locale]}</option>)}</select></label>
        <label>{t('Objective','الهدف')}<input className={field} value={d.objective} onChange={e=>patch({objective:e.target.value})}/></label>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-small">
        <span className="text-ink-muted">{t('Guests:','الضيوف:')}</span>
        {guests.length?guests.map(g=><span key={g.id} className="rounded-full bg-accent-soft px-2.5 py-0.5 font-medium text-ink">{g.name[locale]} · {g.title[locale]}</span>):<span className="text-ink-muted">{t('none yet','ما فيه ضيوف للحين')}</span>}
        <ButtonLink size="sm" variant="secondary" to={paths.studio.section(w,'connect')+'?project='+p.id+'&topic='+d.topic}>{t('Find guests','اختيار الضيوف')}</ButtonLink>
        {p.opportunityId&&<ButtonLink size="sm" variant="ghost" to={paths.studio.section(w,'opportunities')+'?idea='+p.opportunityId}>{t('Linked opportunity','الفرصة المرتبطة')}</ButtonLink>}
      </div>
    </div>
    {/* The four steps of preparing an episode, in order. */}
    <ol aria-label={t('Preparation steps','خطوات التجهيز')} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {steps.map((label,i)=><li key={i} className={'flex items-center gap-2 rounded-md border p-2.5 text-small '+(done[i]?'border-transparent bg-accent-soft text-ink':'border-line bg-surface text-ink-muted')}>
        <span aria-hidden="true" className={'grid size-6 shrink-0 place-items-center rounded-full text-caption font-semibold '+(done[i]?'brand-path text-white':'border border-line-strong')}>{done[i]?'✓':i+1}</span>
        <span className="font-medium">{label}</span><span className="sr-only">{done[i]?t('done','تمت'):t('not yet','لم تتم')}</span>
      </li>)}
    </ol>
    {failed&&<p role="alert">{t('Storage failed. Check local capacity.','تعذر الحفظ. تحقق من سعة التخزين.')}</p>}
    <Step n={1} done={done[0]} open={!editor&&!review} title={t('Research intelligence','البحث العلمي والمصادر')}
      hint={t('Find studies and reliable sources on the topic and save what you need.','دوّر على دراسات ومصادر موثوقة عن الموضوع، واحفظ اللي تحتاجه.')}>
      <Research workspace={w} sources={d.sources} save={s=>patch({sources:[...d.sources,s]})}/>
    </Step>
    <Step n={2} done={done[1]} title={t('Brief, evidence and questions','الموجز والأدلة والأسئلة')+' · '+d.sources.length}
      hint={t('Write what the episode is about, the numbers you rely on, and the questions for the guest.','اكتب فكرة الحلقة، والأرقام اللي تعتمد عليها، والأسئلة للضيف.')}>
      {guests.map(g=><p key={g.id}>{g.name[locale]} · {g.discussion[locale]}</p>)}<Brief d={d} patch={patch}/>
    </Step>
    <Step n={3} done={done[2]} open={editor} title={t('Recording and knowledge editor','التسجيل ومحرر المعرفة')}
      hint={t('Attach the recording, then split it into segments linked to concepts and sources.','اربط التسجيل، وقسّمه لمقاطع مربوطة بالمفاهيم والمصادر.')}>
      <div className="grid min-w-0 gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <select className={field+' min-w-40 flex-1'} value={d.media} onChange={e=>{
            const id=e.target.value
            patch({media:id,rights:assets.find(x=>x.id===id)?.sourceRights??'',review:''})
          }}>
            <option value="">{t('Choose recording','اختر التسجيل')}</option>
            {d.media&&!item&&<option value={d.media}>{t('Preserved original','التسجيل الأصلي المحفوظ')}</option>}
            {assets.map(a=><option key={a.id} value={a.id}>{a.title} · {a.category}</option>)}
          </select>
          <Button onClick={()=>dialog(true)}>{t('Upload','رفع ملف')}</Button>
        </div>
        {blob&&<Player blob={blob} onDuration={length} onTime={seek}/>}
        {d.media&&!blob&&<p>{t('Recording unavailable or loading','جارٍ تحميل التسجيل أو أنه غير متاح')}</p>}
        <Timeline d={d} patch={patch} time={time} duration={duration}/>
      </div>
    </Step>
    <Step n={4} done={done[3]} open={review} title={t('Review and local publication','المراجعة والنشر المحلي')}
      hint={t('Confirm rights and the editorial review, then publish the version.','تأكد من الحقوق والمراجعة التحريرية، وبعدها انشر النسخة.')}>
      <div className="grid gap-3">
        <label>{t('Rights and permissions','الحقوق والأذونات')}<input className={field} value={d.rights} onChange={e=>patch({rights:e.target.value})}/></label>
        <label>{t('Editorial review','المراجعة التحريرية')}<textarea className={field} value={d.review} onChange={e=>patch({review:e.target.value})}/></label>
        <select className={field} value={d.visibility} onChange={e=>patch({visibility:e.target.value})}>
          <option value="internal">{t('Internal','داخلي')}</option><option value="unlisted">{t('Unlisted','غير مدرج')}</option><option value="public">{t('Public · local only','عام · محلي فقط')}</option>
        </select>
        {!ready(d,duration)&&<p>{t('Requires objective, brief, valid timed segments, recording, checked statistics, rights and review.','يلزم هدف وموجز وتسجيل ومقاطع صالحة ومراجعة الأرقام والحقوق والتحرير.')}</p>}
        <label><input type="checkbox" disabled={!ready(d,duration)} checked={approved===signature} onChange={e=>approve(e.target.checked?signature:'')}/> {t('I confirm rights clearance and approve this version','أؤكد امتلاك أذونات الاستخدام وأعتمد هذه النسخة')}</label>
        <Button disabled={!canPublish} onClick={release}>{t('Publish locally','نشر محلي')}</Button>
        {versions.toSorted((a,b)=>a.date.localeCompare(b.date)).map((v,i)=><details key={v.id}>
          <summary className="cursor-pointer">v{i+1} · {new Date(v.date).toLocaleString()} · {v.draft.visibility}</summary>
          <h4>{v.project.title}</h4><p className="whitespace-pre-wrap">{v.draft.brief}</p>
          <Player blob={v.original}/>
          {v.draft.segments.map(s=><p key={s.id}>{s.start}–{s.end} · {s.text}</p>)}
        </details>)}
      </div>
    </Step>
    <MediaAssetFormDialog open={upload} onClose={()=>dialog(false)} onSave={async input=>{
      const m=await studioMediaRepository.create(w,input)
      await reload();patch({media:m.id,rights:m.sourceRights,review:''})
    }}/>
  </>
}
/** One preparation step: number (or ✓ when done), title, one line on its purpose, then its tools. */
function Step({n,title,hint,done,open,children}:{n:number;title:string;hint:string;done:boolean;open?:boolean;children:ReactNode}){
  return <details className="group grid min-w-0 rounded-md border border-line bg-surface shadow-sm open:shadow-md" open={open}>
    <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
      <span aria-hidden="true" className={'grid size-8 shrink-0 place-items-center rounded-full text-small font-semibold '+(done?'brand-path text-white':'border-2 border-brand-violet text-ink')}>{done?'✓':n}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-h4 font-semibold">{title}</span>
        <span className="block text-small text-ink-muted">{hint}</span>
      </span>
      <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-ink-muted transition-transform group-open:rotate-180"/>
    </summary>
    <div className="min-w-0 border-t border-line p-4">{children}</div>
  </details>
}

/** Published episodes (fictional demo). Selecting one shows what it relied on and how it did. */
function PublishedEpisodes({w,data,filter,startFrom}:{w:string;data:Dataset;filter:(x:Dataset['episodes'][number])=>boolean;startFrom:(x:Dataset['episodes'][number])=>Promise<void>}){
  const {t,locale}=useLanguage()
  const [id,setId]=useState('')
  const x=data.episodes.find(e=>e.id===id)
  const stats=x?summarize(data,'2026-11-01','2026-11-28',-1,x.id):null
  const sessions=x?data.sessions.filter(s=>s.episodeId===x.id):[]
  const requests=[...new Set(sessions.map(s=>s.requestId).filter(Boolean))].map(g=>({gap:data.gaps.find(v=>v.id===g)!,n:sessions.filter(s=>s.requestId===g).length})).sort((a,b)=>b.n-a.n)
  const archive=x?data.archive.filter(a=>a.episodeId===x.id):[]
  const covered=x?data.gaps.filter(g=>g.episodeId===x.id):[]
  const section=(name:'analytics'|'opportunities'|'archive')=>paths.studio.section(w,name)
  const card='grid gap-1 rounded-sm border border-line p-3'
  return <div className="mt-3 grid gap-3">
    <div className="grid gap-2 md:grid-cols-3">{data.episodes.filter(filter).map(e=>
      <button key={e.id} aria-pressed={id===e.id} onClick={()=>setId(id===e.id?'':e.id)}
        className={'rounded-sm border p-3 text-start '+(id===e.id?'studio-step-current border-transparent':'border-line bg-surface hover:bg-elevated')}>
        {e.title[locale]}<span className="block text-caption text-ink-muted">{data.programs.find(p=>p.id===e.programId)?.name[locale]} · {data.topics[e.topic][locale]} · {e.minutes} {t('min','دقيقة')}</span>
      </button>)}</div>
    {x&&stats&&<section aria-label={x.title[locale]} className="grid gap-3 rounded-md border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-caption text-ink-muted">{data.programs.find(p=>p.id===x.programId)?.name[locale]} · {data.topics[x.topic][locale]} · {x.minutes} {t('min','دقيقة')}</p>
          <h3 className="text-h4 font-semibold">{x.title[locale]}</h3>
        </div>
        <span className="rounded-full border border-success/40 bg-success/10 px-3 py-1 text-caption font-semibold text-success-ink">{t('Published','منشورة')}</span>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[[t('Listeners','المستمعون'),stats.listeners],[t('Sessions','الجلسات'),stats.count],[t('Listening hours','ساعات الاستماع'),stats.hours],[t('Finished it','أكملوها للنهاية'),stats.retention[4]+'%']].map(([k,v])=>
          <div key={String(k)} className="rounded-sm bg-elevated p-3"><dt className="text-caption text-ink-muted">{k}</dt><dd className="text-h4 font-semibold tabular-nums">{v}</dd></div>)}
      </dl>
      <div className="grid gap-3 md:grid-cols-2">
        <div className={card}>
          <h4 className="font-semibold">{t('What it relied on','وش استندت عليه')}</h4>
          {archive.length?archive.map(a=><p key={a.id} className="text-small">{t('Archive recording','تسجيل أرشيفي')}: <Link className="font-semibold text-accent-ink hover:underline" to={section('archive')+'?record='+a.id}>«{a.title[locale]}»</Link> · <span className="tabular-nums">{a.year}</span></p>)
            :<p className="text-small text-ink-muted">{t('No linked archive material.','ما فيه مادة أرشيفية مرتبطة.')}</p>}
          {covered.map(g=><p key={g.id} className="text-small text-ink-muted">{t('Touched on ','تطرّقت لموضوع ')}«{g.name[locale]}» {t('for','في')} {g.minutes} {t('min','دقيقة')}</p>)}
        </div>
        <div className={card}>
          <h4 className="font-semibold">{t('What its listeners asked for next','وش طلب مستمعوها بعدها؟')}</h4>
          {requests.length?requests.map(({gap,n})=>{const idea=data.opportunities.find(o=>o.gapId===gap.id)
            return <p key={gap.id} className="text-small">«{gap.name[locale]}» · <span className="tabular-nums">{n}</span> {t('requests','طلب')}{idea&&<> · <Link className="font-semibold text-accent-ink hover:underline" to={section('opportunities')+'?idea='+idea.id}>{t('episode idea','فكرة حلقة')}</Link></>}</p>})
            :<p className="text-small text-ink-muted">{t('No requests yet.','ما فيه طلبات.')}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink size="sm" to={section('analytics')+'?episode='+x.id}>{t('See its full performance','شوف أداءها كامل')}</ButtonLink>
        <Button size="sm" variant="secondary" onClick={()=>void startFrom(x)}>{t('Start a follow-up episode from it','ابدأ حلقة متابعة منها')}</Button>
      </div>
    </section>}
  </div>
}
