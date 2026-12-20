import {prepare_invitation,releasedFields} from '../../contributors/access'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Bookmark, Languages, GraduationCap, UserPlus } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { useStudioLocation } from '@/layouts/studio/useStudioLocation'
import { usePreferences } from '@/stores/preferencesStore'
import { useT } from '@/hooks/useT'
import { paths } from '@/routes/paths'
import { DEMO_WORKSPACE_ID } from '@/data/seed/studioDemo'
import { useStudioProjects } from '../production/useStudioProjects'
import { areas, availability, roles, states, writeDirectory, matches, readDirectory, type Directory, type Profile } from './directory'
import { field, Modal, ProfileForm, useLanguage } from './ProfileForm'

export default function Connect() {
  const {workspaceId,activeTab} = useStudioLocation()
  const [params] = useSearchParams()
  const lang = params.get('lang')
  useEffect(()=>{
    if(lang==='ar'||lang==='en') usePreferences.getState().setLocale(lang)
  },[lang])
  const topic = params.get('topic')??''
  return <DirectoryView key={[workspaceId,activeTab?.panel,topic].join(':')} workspace={workspaceId}
    initialTopic={areas.some((_,i)=>String(i)===topic)?topic:''} idea={params.get('idea')}/>
}

function DirectoryView({workspace,initialTopic,idea}:{workspace:string;initialTopic:string;idea:string|null}) {
  const {locale,t} = useLanguage()
  const translate = useT()
  const {activeTab} = useStudioLocation()
  const panel = activeTab?.panel
  const [search] = useSearchParams()
  const requested = search.get('project')
  // The shortlist is a filter of the directory, not a separate page.
  const [savedOnly,setSavedOnly] = useState(search.get('tab')==='shortlist')
  const {projects,loading,error,reload} = useStudioProjects(workspace)
  const [data,setData] = useState(()=>{
    try { return readDirectory(workspace) } catch { return null }
  })
  const [attach,setAttach]=useState(false)
  useEffect(()=>{
    function sync(){
      setModal(null)
      setData(readDirectory(workspace))
    }
    window.addEventListener('storage',sync)
    return ()=>window.removeEventListener('storage',sync)
  },[workspace])
  const [failed,setFailed] = useState(false)
  const [query,setQuery] = useState('')
  const [expertise,setExpertise] = useState('')
  const [topic,setTopic] = useState(initialTopic)
  const [years,setYears] = useState('')
  const [available,setAvailable] = useState('')
  const [statusFilter,setStatusFilter] = useState(-1)
  const [modal,setModal] = useState<'view'|'edit'|'new'|null>(null)
  const [id,setId] = useState('')
  const [project,setProject] = useState('')
  const [note,setNote] = useState('')
  const [message,setMessage] = useState('')
  const demo = workspace===DEMO_WORKSPACE_ID
  const simulated = t('Simulated invitations only. No messages are sent.','الدعوات محاكاة فقط. لن تُرسل أي رسائل.')
  if (!data) return <p role="alert">{t('Unable to read local profiles. Check browser storage.','تعذر تحميل الملفات. تحقق من التخزين المحلي.')}</p>
  const guest = data.profiles.find(p=>p.id===id)
  const saved = data.shortlist.includes(id)
  const linked = data.links.some(l=>l.guest===id && l.project===project)
  const invited = data.invitations.some(i=>i.guest===id && i.project===project && i.status<2)
  const results = data.profiles.filter(p=>(!savedOnly || data.shortlist.includes(p.id)) && matches(p,query,expertise,topic,years,available))
  const storageError = failed && <p role="alert" className="text-error-ink">{t('Local save failed. Check available storage.','تعذر الحفظ محليًا. تحقق من مساحة التخزين.')}</p>
  function commit(next:Directory) {
    try {
      writeDirectory(workspace,next)
      setData(next)
      setFailed(false)
      return true
    } catch {setFailed(true); return false}
  }
  function reset() {
    setQuery('');setExpertise('');setTopic('');setYears('');setAvailable('')
  }
  function view(p:Profile) {
    setAttach(false);setId(p.id)
    setMessage('')
    setNote('')
    setProject(projects.find(x=>x.id===requested)?.id??projects.find(x=>x.opportunityId===idea)?.id??data!.links.find(l=>l.guest===p.id)?.project??'')
    setModal('view')
  }
  function toggle(guestId:string) {
    const list = data!.shortlist
    commit({...data!,shortlist:list.includes(guestId)?list.filter(x=>x!==guestId):[...list,guestId]})
  }
  function filter(label:string,value:string,set:(x:string)=>void,options:string[],values?:string[]) {
    return <label className="min-w-0">{label}
      <select className={field} value={value} onChange={e=>set(e.target.value)}>
        <option value="">{t('All','الكل')}</option>
        {options.map((name,i)=><option key={name} value={values?.[i]??i}>{name}</option>)}
      </select>
    </label>
  }
  const detail = (p:Profile) => <div className="grid gap-2 text-small">
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-full bg-accent-soft px-2 py-1 font-medium text-accent-ink">{areas[p.expertise][locale]}</span>
      <span>{p.years} {t('years of experience','سنوات خبرة')}</span>
      <span className={p.availability===0?'text-success-ink':'text-ink-muted'}>{availability[p.availability][locale]}</span>
    </div>
    {p.qualification[locale]&&<p className="flex items-center gap-2"><GraduationCap className="size-4 shrink-0"/>{p.qualification[locale]}</p>}
    {p.languages[locale]&&<p className="flex items-center gap-2"><Languages className="size-4 shrink-0"/>{p.languages[locale]}</p>}
    <p className="font-medium">{p.discussion[locale]}</p>
    <p className="text-caption text-ink-muted">{p.topics.map(i=>areas[i][locale]).join(' · ')}</p>
  </div>
  const title = translate(activeTab!.label)
  const production = paths.studio.section(workspace,'production')
  return <div className="grid gap-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-h3 font-semibold">{title} · {panel==='invitations'?data.invitations.length:results.length}</h1>
        <p className="mt-1 text-small text-ink-muted">{demo && translate('studio.demoFictional')+' · '}{simulated}</p>
      </div>
      {!panel && <Button onClick={()=>{setId('');setModal('new')}}><UserPlus className="size-4"/>{t('Add a guest','إضافة ضيف')}</Button>}
    </header>
    {!modal && storageError}
    {panel==='invitations'? (!data.invitations.length ?
      <section className="grid justify-items-start gap-3 rounded-md border border-line bg-surface p-5 shadow-sm">
        <h2 className="text-h4 font-semibold">{t('No invitations yet','ما فيه دعوات للحين')}</h2>
        <ol className="grid gap-1 text-small text-ink-muted">
          <li>1. {t('Pick a guest from the directory','اختاري ضيف من دليل الضيوف')}</li>
          <li>2. {t('Link them to an episode','اربطيه بحلقة من حلقاتك')}</li>
          <li>3. {t('Send the invitation: it shows up here with its reply','أرسلي الدعوة، وتطلع هنا مع ردّه')}</li>
        </ol>
        <ButtonLink variant="secondary" to={paths.studio.section(workspace,'connect')}>{t('Choose your first guest','اختر أول ضيف')}</ButtonLink>
      </section> : <>
      <div role="group" aria-label={t('Status','الحالة')} className="flex flex-wrap gap-2 text-small">
        {[-1,0,1,2,3].map(s=>{
          const count = s<0 ? data.invitations.length : data.invitations.filter(i=>i.status===s).length
          if (s>=0 && !count) return null
          return <button key={s} type="button" aria-pressed={statusFilter===s} onClick={()=>setStatusFilter(s)}
            className={'pressable rounded-full border px-3 py-1.5 '+(statusFilter===s?'border-transparent bg-accent-soft font-semibold text-ink':'border-line text-ink-muted hover:bg-elevated')}>
            {s<0?t('All','الكل'):states[s][locale]} <span className="tabular-nums">· {count}</span>
          </button>
        })}
      </div>
      {/* One card per episode: who was invited to it, and where each reply stands. */}
      {[...new Set(data.invitations.map(i=>i.project))].map(projectId=>{
        const invites = data.invitations.filter(i=>i.project===projectId && (statusFilter<0 || i.status===statusFilter))
        if (!invites.length) return null
        const episodeTitle = projects.find(p=>p.id===projectId)?.title ?? invites[0].episodeTitle ?? projectId
        return <section key={projectId} aria-label={episodeTitle} className="rounded-md border border-line bg-surface p-4 shadow-sm sm:p-5">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="min-w-0">
              <p className="text-caption text-ink-muted">{t('Episode','الحلقة')}</p>
              <h2 className="font-semibold text-ink">{episodeTitle}</h2>
            </div>
            <ButtonLink size="sm" variant="ghost" to={production+'?episode='+projectId}>{t('Open episode brief','فتح موجز الحلقة')}</ButtonLink>
          </header>
          <ul className="divide-y divide-line">{invites.map(inv=>{
            const person = data.profiles.find(p=>p.id===inv.guest)
            const disclosure = inv.status===1 ? releasedFields(workspace,inv.guest,inv.id) : undefined
            const tone = ['border-warning/40 bg-warning/10 text-warning-ink','border-success/40 bg-success/10 text-success-ink','border-error/40 bg-error/10 text-error-ink','border-line bg-elevated text-ink-muted'][inv.status]
            return <li key={inv.id} className="flex flex-wrap items-start gap-3 py-3 [overflow-wrap:anywhere]">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-small font-semibold">
                {person ? person.name[locale].split(/\s+/).slice(0,2).map(w=>w[0]).join(' ') : '—'}
              </span>
              <div className="grid min-w-0 flex-1 gap-1">
                {person ? <button className="text-start font-semibold hover:underline" onClick={()=>view(person)}>{person.name[locale]}</button> : <span className="text-ink-muted">{t('Withdrawn profile','ملف منسحب')}</span>}
                {disclosure && <p className="text-small">{[disclosure.name,disclosure.title].filter(Boolean).join(' · ')}</p>}
                {inv.note && <p className="text-small text-ink-muted">«{inv.note}»</p>}
                <p className="text-caption text-ink-muted">{t('Sent','أُرسلت')} {new Date(inv.date).toLocaleDateString(locale)}</p>
              </div>
              <div className="grid justify-items-end gap-2">
                <span className={'rounded-full border px-3 py-1 text-caption font-semibold '+tone}>{states[inv.status][locale]}</span>
                {!inv.status && <div className="flex flex-wrap justify-end gap-2">
                  {(inv.guest.startsWith('portal-')?[3]:[1,2,3]).map(status=><Button key={status} size="sm" variant={status===3?'ghost':'secondary'} onClick={()=>commit({...data,invitations:data.invitations.map(i=>i.id===inv.id?{...i,status}:i)})}>
                    {[ '',t('Simulate acceptance','محاكاة القبول'),t('Simulate decline','محاكاة الرفض'),t('Cancel invitation','إلغاء الدعوة')][status]}
                  </Button>)}
                </div>}
              </div>
            </li>
          })}</ul>
        </section>
      })}
    </>) : <>
      <div role="group" aria-label={t('Show','عرض')} className="flex w-fit rounded-full border border-line bg-surface p-1 text-small">
        {([[false,t('All guests','كل الضيوف'),data.profiles.length],[true,t('Saved','المحفوظون'),data.shortlist.length]] as const).map(([value,label,count])=>
          <button key={String(value)} type="button" aria-pressed={savedOnly===value} onClick={()=>setSavedOnly(value)}
            className={'pressable inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 '+(savedOnly===value?'studio-step-current font-semibold text-ink':'text-ink-muted hover:text-ink')}>
            {value && <Bookmark className="size-4" fill="currentColor" aria-hidden="true"/>}{label}<span className="tabular-nums">· {count}</span>
          </button>)}
      </div>
      <div className="grid grid-cols-2 items-end gap-2 rounded-md border border-line bg-surface p-3 text-small md:grid-cols-3 xl:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]">
        <label className="min-w-0">{t('Search guests','البحث عن ضيوف')}
          <input className={field} type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Name, role or keyword','الاسم أو المهنة أو كلمة')}/>
        </label>
        {filter(t('Expertise','التخصص'),expertise,setExpertise,areas.map(a=>a[locale]))}
        {filter(t('Topic','الموضوع'),topic,setTopic,areas.map(a=>a[locale]))}
        {filter(t('Experience','الخبرة'),years,setYears,['5+','10+','15+'],['5','10','15'])}
        {filter(t('Availability','التفرغ'),available,setAvailable,availability.map(a=>a[locale]))}
        <Button variant="ghost" onClick={reset}>{t('Reset','إعادة ضبط')}</Button>
      </div>
      {!results.length && <p role="status">{savedOnly && !data.shortlist.length?t('No saved guests yet. Tap the bookmark on a guest to save them here.','ما حفظتِ أي ضيف بعد. اضغطي علامة الحفظ على بطاقة الضيف عشان يطلع هنا.'):t('No matching profiles.','لا توجد ملفات مطابقة.')}</p>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {results.map(p=>{
          const marked = data.shortlist.includes(p.id)
          return <article key={p.id} className="flex min-w-0 flex-col gap-3 rounded-md border border-line bg-surface p-4 shadow-sm [overflow-wrap:anywhere]">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full font-semibold"
                style={{background:'color-mix(in srgb, var('+['--violet','--peach','--periwinkle','--turquoise'][p.expertise%4]+') 25%, var(--mf-surface))'}}>
                {p.name[locale].split(/\s+/).slice(0,2).map(word=>word[0]).join(' ')}
              </span>
              <div className="min-w-0 flex-1"><h2 className="font-semibold">{p.name[locale]}</h2><p className="text-small text-ink-muted">{p.title[locale]}</p></div>
              <Button variant="ghost" size="sm" aria-label={(marked?t('Saved','محفوظ'):t('Save guest','احفظ الضيف'))+' · '+p.name[locale]} aria-pressed={marked} onClick={()=>toggle(p.id)}>
                <Bookmark className="size-5 text-accent-ink" fill={marked?'currentColor':'none'}/>
              </Button>
            </div>
            {detail(p)}
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <span className="text-caption text-ink-muted">{p.fictional?t('Fictional profile','ملف خيالي'):t('Local profile','ملف محلي')}</span>
              <Button size="sm" variant="secondary" onClick={()=>view(p)}>{t('View profile','عرض الملف')}</Button>
            </div>
          </article>
        })}
      </div>
    </>}
    {modal && <Modal key={modal} title={modal==='new'?t('Add a guest','إضافة ضيف'):modal==='edit'?t('Edit profile','تعديل الملف'):guest!.name[locale]} close={()=>setModal(null)}>
      {storageError}
      {modal!=='view' ? <ProfileForm profile={guest} save={p=>{
        if(commit({...data,profiles:[p,...data.profiles.filter(x=>x.id!==p.id)]})) {
          reset()
          view(p)
        }
      }}/> : guest && <div className="grid gap-3 [overflow-wrap:anywhere]">
        <p>{guest.title[locale]} · {guest.fictional?t('Fictional profile','ملف خيالي'):t('Local profile','ملف محلي')}</p>
        {detail(guest)}
                {guest.portal?<p>{[guest.bio,guest.formats,guest.tags].filter(Boolean).join(' · ')}</p>:<p>{roles[guest.role??3][locale]} · {guest.tags}</p>}
        <p>{t('Collaboration','التعاون')} · {guest.interests||'—'} · {t('Sponsorship','الرعاية')} · {guest.sponsorship||'—'}</p>
        <p className="text-caption">{t('Simulation only. Identity','محاكاة فقط. الهوية')} · {guest.identityDemo?t('Simulated review','مراجعة تجريبية'):t('Unchecked','غير متحققة')} · {t('Qualifications','المؤهلات')} · {guest.qualificationDemo?t('Simulated review','مراجعة تجريبية'):t('Unchecked','غير متحققة')}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={()=>toggle(id)}>{saved?t('Remove from saved','إزالة من المحفوظين'):t('Save guest','احفظ الضيف')}</Button>
          {!guest.portal&&<Button size="sm" variant="ghost" onClick={()=>setModal('edit')}>{t('Edit profile','تعديل الملف')}</Button>}
        </div>
        <h3 className="border-t border-line pt-3 font-semibold">{t('Episode projects','مشاريع الحلقات')}</h3>
        {data.links.filter(l=>l.guest===id).map(l=><p key={l.project} className="text-small">{t('Linked','مرتبط')} · {projects.find(p=>p.id===l.project)?.title}</p>)}
        {loading ? <p>{translate('state.loading')}</p> : error ? <Button onClick={()=>void reload()}>{t('Retry loading projects','إعادة تحميل المشاريع')}</Button> :
          !projects.length ? <ButtonLink to={paths.studio.section(workspace,'content')+'?new=1'}>{t('Create an episode in the library','أنشئ حلقة في مكتبة الحلقات')}</ButtonLink> : <>
          <label>{t('Select an episode','اختر حلقة')}
            <select className={field} value={project} onChange={e=>{setProject(e.target.value);setMessage('')}}>
              <option value="">{t('Choose a project','اختر مشروعًا')}</option>
              {projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </label>
          <Button variant="secondary" disabled={!project} onClick={()=>{
            if(commit({...data,links:linked?data.links.filter(l=>l.guest!==id||l.project!==project):[...data.links,{guest:id,project}]})) setMessage('')
          }}>{linked?t('Unlink guest','إلغاء الربط'):t('Link guest to episode','ربط الضيف بالحلقة')}</Button>
          {linked&&<ButtonLink to={production+'?episode='+project}>{t('Open episode brief','فتح موجز الحلقة')}</ButtonLink>}
          <label>{t('Invitation note','نص الدعوة')}<textarea className={field} rows={2} maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></label>
          <p className="text-small text-ink-muted">{simulated}</p>
          {guest.portal&&<label><input type="checkbox" checked={attach} onChange={e=>setAttach(e.target.checked)}/> {t('Include a copy of the episode brief','إرفاق نسخة من موجز الحلقة')}</label>}
          {guest.portal&&!guest.canInvite&&<p>{t('Invitations paused','الدعوات متوقفة')}</p>}
          <Button disabled={!project||invited||guest.availability===2||guest.canInvite===false} onClick={()=>{
            let brief=''
            try{
              if(guest.portal){
                prepare_invitation(workspace,id,project)
                if(attach)brief=JSON.parse(localStorage.getItem('studio:episode:'+workspace+':'+project)??'{}').brief??''
              }
            }catch{setFailed(true);return}
            if(commit({...data,invitations:[{id:crypto.randomUUID(),guest:id,project,episodeTitle:projects.find(x=>x.id===project)?.title,brief,note:note.trim(),status:0,date:new Date().toISOString()},...data.invitations]})) {
              setNote('')
              setMessage(t('Simulated invitation saved','تم حفظ الدعوة التجريبية'))
            }
          }}>{invited?t('Already invited','تمت الدعوة مسبقًا'):guest.availability===2?t('Unavailable','غير متاح'):t('Simulate invitation','محاكاة الدعوة')}</Button>
          {message && <p role="status">{message}</p>}
          {invited && !panel && <ButtonLink variant="ghost" to={paths.studio.section(workspace,'connect')+'?tab=invitations'}>{translate('nav.studio.invitations')}</ButtonLink>}
        </>}
      </div>}
    </Modal>}
  </div>
}