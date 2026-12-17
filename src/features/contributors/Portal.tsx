import {useEffect,useState} from 'react'
import {Link,useLocation,useNavigate,useSearchParams} from 'react-router'
import {Mic,Mail,ShieldCheck} from 'lucide-react'
import {Logo} from '@/components/brand/Logo'
import {Button,ButtonLink} from '@/components/ui/Button'
import {QuickLanguageToggle,QuickThemeToggle} from '@/components/preferences/PreferenceControls'
import {usePreferences} from '@/stores/preferencesStore'
import {DEMO_WORKSPACE_ID} from '@/data/seed/studioDemo'
import {useLanguage} from '../studio/connect/ProfileForm'
import {areas,availability,states} from '../studio/connect/directory'
import {search_contributors} from './access'
import {hasProfile,owner,received,respond,saveOwner,type Owner} from './repository'
import {Setup} from './Setup'
import {Verify} from './Verify'

const card='rounded-lg border border-line bg-surface p-5 shadow-sm sm:p-8'
const join='/connect/join',me='/connect/me'
export default function Portal(){
  const {locale,t}=useLanguage()
  const [params]=useSearchParams()
  const lang=params.get('lang')
  const personal=useLocation().pathname===me
  const navigate=useNavigate()
  const [step,set]=useState<'start'|'verify'|'form'>('start')
  const [international,choose]=useState(false)
  const [user,refresh]=useState(()=>personal?owner():null)
  const [failed,fail]=useState(false)
  const [status,filter]=useState(-1)
  const [notice,tell]=useState('')
  const [revision,update]=useState(0)
  useEffect(()=>{if(lang==='ar'||lang==='en')usePreferences.getState().setLocale(lang)},[lang])
  useEffect(()=>{
    function sync(){refresh(personal?owner():null);update(n=>n+1)}
    window.addEventListener('storage',sync)
    return ()=>window.removeEventListener('storage',sync)
  },[personal])
  useEffect(()=>{refresh(personal?owner():null);set('start');window.scrollTo(0,0)},[personal])
  function save(next:Owner){
    try{
      saveOwner(next);refresh(next);set('start');fail(false);tell(t('Saved on this device','تم الحفظ على هذا الجهاز'))
      if(!personal)navigate(me)
    }catch{fail(true)}
  }
  const publicProfiles=search_contributors(DEMO_WORKSPACE_ID,'public')
  const invitations=personal&&user?received(user.id):[]
  const description=t('This browser simulates privacy and organization access in WS-DEMO. Anyone with this browser profile can access local data. Use fictional details only.','محاكاة محلية للخصوصية وصلاحيات الجهات في WS-DEMO. يمكن لمن يستخدم ملف المتصفح نفسه الوصول للبيانات. استخدم بيانات خيالية فقط.')
  return <div className="min-h-dvh bg-canvas text-ink">
    <header className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-4">
      <Link to={join} onClick={()=>set('start')} className="me-auto flex items-center gap-2 font-semibold"><Logo variant="mark"/> <span className="hidden sm:inline">MUFTARAQ Connect</span></Link>
      <ButtonLink size="sm" variant="ghost" to={personal?join:me}>{personal?t('Community','المجتمع'):t('My space','مساحتي')}</ButtonLink>
      <QuickLanguageToggle/><QuickThemeToggle/>
    </header>
    <main id="main" className="mx-auto grid max-w-5xl gap-5 px-4 pb-12 [overflow-wrap:anywhere]">
      <p className="text-small text-ink-muted">{description}</p>
      {failed&&<p role="alert">{t('Could not save. Check local storage and retry.','تعذر الحفظ. تحقق من التخزين المحلي وأعد المحاولة.')}</p>}
      {step==='verify'?<section className={card}><Verify done={v=>{choose(v);set('form')}} back={()=>set('start')}/></section>:
      step==='form'?<section className={card}><Setup prior={user} international={user?.international??international} save={save} back={()=>set('start')}/></section>:
      personal?user?<>
        <section className={card+' grid gap-3'}>
          <h1 className="text-h2 font-semibold">{user.name}</h1>
          <p>{user.title} · {areas[user.expertise][locale]} · {availability[user.availability][locale]}</p>
          <p>{user.bio}</p>
          <p className="text-small text-ink-muted">{t('Identity approved in simulation · Qualifications unverified','الهوية مقبولة بالمحاكاة · المؤهلات غير متحقق منها')}</p>
          <p>{!user.active?t('Discovery withdrawn','تم الانسحاب من الاكتشاف'):user.visibility==='media'?t('Authorized media only','للجهات الإعلامية المصرح لها'):user.visibility==='anonymous'?t('Anonymous discovery','الاكتشاف المجهول'):t('Public profile','ملف عام')}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={()=>set('form')}>{t('Edit profile and privacy','تعديل الملف والخصوصية')}</Button>
            <Button variant="secondary" disabled={!user.active} onClick={()=>save({...user,invitations:!user.invitations})}>{user.invitations?t('Pause invitations','إيقاف الدعوات'):t('Allow invitations','تفعيل الدعوات')}</Button>
            <Button variant="ghost" onClick={()=>save({...user,active:!user.active,invitations:false,permissions:{}})}>{user.active?t('Withdraw from discovery','الانسحاب من الاكتشاف'):t('Restore discovery','استئناف الظهور')}</Button>
          </div>
          {notice&&<span role="status">{notice}</span>}
        </section>
        <section className={card+' grid gap-4'}>
          <h2 className="text-h3 font-semibold">{t('My invitations','دعواتي')} · {invitations.length}</h2>
          <div className="flex flex-wrap gap-2">{[-1,0,1,2,3].map(i=><Button key={i} variant={status===i?'primary':'secondary'} size="sm" onClick={()=>filter(i)}>{i===-1?t('All','الكل'):states[i][locale]}</Button>)}</div>
          {!invitations.some(i=>status<0||i.status===status)&&<p>{t('No invitations here yet.','لا توجد دعوات هنا حتى الآن.')}</p>}
          {invitations.filter(i=>status<0||status===i.status).map(i=><article className="grid gap-2 border-t border-line pt-4" key={i.id+revision}>
            <h3 className="font-semibold">{i.episodeTitle} · {states[i.status][locale]}</h3>
            <p className="text-small">WS-DEMO · {t('Simulated','محاكاة')} · {new Date(i.date).toLocaleDateString(locale)}</p>
            <p>{i.note}</p>
            {i.brief&&<details><summary>{t('Episode brief','موجز الحلقة')}</summary><p className="whitespace-pre-line">{i.brief}</p></details>}
            {user.active&&i.status<=1&&<form className="grid gap-2" onSubmit={e=>{
              e.preventDefault()
              const data=new FormData(e.currentTarget)
              const next={...user,permissions:{...user.permissions,[i.id]:{name:data.has('name'),title:data.has('title')}}}
              try{if(!i.status)respond(next,i.id,1);else saveOwner(next)
                refresh(next);fail(false);tell(t('Saved','تم الحفظ'))
              }catch{fail(true)}
            }}>
              <p>{t('Additional disclosure to this invitation only after acceptance','إفصاح إضافي لهذه الدعوة فقط بعد قبولها')}</p>
              <label><input name="name" type="checkbox" defaultChecked={user.permissions[i.id]?.name}/> {t('Share display name','مشاركة اسم العرض')}</label>
              <label><input name="title" type="checkbox" defaultChecked={user.permissions[i.id]?.title}/> {t('Share professional title','مشاركة المسمى المهني')}</label>
              <div className="flex flex-wrap gap-2">
                <Button type="submit">{i.status?t('Update disclosure','تحديث الإفصاح'):t('Accept invitation','قبول الدعوة')}</Button>
                {!i.status&&<Button variant="secondary" onClick={()=>{
                  try{respond(user,i.id,2);update(n=>n+1);fail(false)}catch{fail(true)}
                }}>{t('Decline invitation','رفض الدعوة')}</Button>}
              </div>
            </form>}
          </article>)}
        </section>
      </>:<section className={card}><h1 className="mb-4 text-h3">{t('No profile on this device','لا يوجد ملف على هذا الجهاز')}</h1><ButtonLink to={join}>{t('Join','انضم الآن')}</ButtonLink></section>:<>
        <section className={card+' grid gap-6 sm:py-16'} style={{backgroundImage:'radial-gradient(ellipse at 10% 0%,#9360f534,transparent 58%),radial-gradient(ellipse at 94% 10%,#36cddd32,transparent 48%),linear-gradient(140deg,#5285ff15,#ff93b825)'}}>
          <h1 className="text-3xl font-bold leading-relaxed sm:text-5xl sm:leading-relaxed">{t('Your knowledge deserves to be heard.','معرفتك تستحق أن تُسمع.')}</h1>
          <p className="max-w-2xl text-lg leading-loose">{t('Bring your experience to Arabic media and help shape conversations that deepen understanding.','ساهم بخبرتك في صناعة محتوى عربي أكثر عمقًا، وكن جزءًا من الحوارات التي تصنع أثرًا معرفيًا حقيقيًا.')}</p>
          <Button className="justify-self-start whitespace-normal" onClick={()=>hasProfile()?navigate(me):set('verify')}>{hasProfile()?t('My professional profile','ملفي المهني'):t('Join the MUFTARAQ expert community','انضم إلى مجتمع خبراء مُفترق')}</Button>
        </section>
        <div className="grid gap-3 sm:grid-cols-3">{[Mic,Mail,ShieldCheck].map((Icon,i)=><article key={i} className={card}>
          <Icon className="mb-3 text-accent-ink"/>{[t('Bring professional or lived experience to the microphone.','شارك خبرتك المهنية أو تجربتك الحياتية عبر الميكروفون.'),t('Read episode briefs before accepting invitations.','اطّلع على موجز الحلقة قبل قبول الدعوة.'),t('Choose who discovers your profile and what to share.','حدّد من يكتشف ملفك وما تشاركه بعد القبول.')][i]}</article>)}</div>
        {publicProfiles.map(p=><article className={card+' grid gap-2'} key={p.id}>
          <h2 className="font-semibold">{p.name[locale]} · {p.title[locale]}</h2>
          <p>{p.discussion[locale]} · {p.years} {t('years','سنوات')} · {availability[p.availability][locale]} {p.tags}</p>
          <p>{[p.bio,p.qualification[locale],p.languages[locale],p.interests,p.formats].filter(Boolean).join(' · ')}</p>
        </article>)}
      </>}
    </main>
  </div>
}