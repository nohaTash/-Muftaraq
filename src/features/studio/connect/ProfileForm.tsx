import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { usePreferences } from '@/stores/preferencesStore'
import { areas, availability, roles, type Profile } from './directory'

export const field = 'mt-1 block min-h-10 w-full min-w-0 rounded-sm border border-line bg-canvas px-2 text-body text-ink'
export function useLanguage() {
  const locale = usePreferences(s=>s.locale)
  return {locale,t:(en:string,ar:string)=>locale==='ar'?ar:en}
}

export function Modal({title,close,children}:{title:string;close:()=>void;children:ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  const {t} = useLanguage()
  useEffect(()=>{
    const dialog = ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} aria-labelledby="connect-title" onCancel={close}
    className="m-auto max-h-[90dvh] w-[min(94vw,38rem)] overflow-y-auto rounded-lg border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-scrim">
    <div className="mb-4 flex items-center justify-between gap-2">
      <h2 id="connect-title" className="text-h3 font-semibold">{title}</h2>
      <Button size="sm" variant="ghost" onClick={close}>{t('Close','إغلاق')}</Button>
    </div>
    {children}
  </dialog>
}

export function ProfileForm({profile,save}:{profile?:Profile;save:(p:Profile)=>void}) {
  const {locale,t} = useLanguage()
  const [selected,setSelected] = useState(profile?.topics??[])
  const fields = {
    name:t('Full name','الاسم الكامل'), title:t('Professional title','المسمى المهني'),
    qualification:t('Qualifications','المؤهلات'), discussion:t('Discussion topics','محاور النقاش'),
    languages:t('Languages','اللغات'),
  }
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    function label(key:keyof typeof fields) {
      const value = String(data.get(key)).trim()
      const original = profile?.[key]
      return original && original[locale]===value ? original : {ar:value,en:value}
    }
    save({
      role:Number(data.get('role')),tags:String(data.get('tags')),interests:String(data.get('interests')),
      sponsorship:String(data.get('sponsorship')),identityDemo:data.has('identityDemo'),qualificationDemo:data.has('qualificationDemo'),
      id:profile?.id??crypto.randomUUID(), fictional:profile?.fictional??false,
      name:label('name'), title:label('title'), discussion:label('discussion'),
      languages:label('languages'), qualification:label('qualification'),
      expertise:Number(data.get('expertise')),years:Number(data.get('years')),
      availability:Number(data.get('availability')),topics:selected,
    })
  }
  return <form onSubmit={submit} className="grid gap-3 text-small sm:grid-cols-2">
    {(Object.keys(fields) as (keyof typeof fields)[]).map(key=><label key={key}>
      {fields[key]}<input className={field} name={key} required pattern=".*\S.*" maxLength={key==='discussion'?200:90} defaultValue={profile?.[key][locale]}/>
    </label>)}
    <label>{t('Years of experience','سنوات الخبرة')}<input className={field} required name="years" type="number" min="0" max="90" defaultValue={profile?.years}/></label>
    <label>{t('Expertise','التخصص')}<select name="expertise" className={field} defaultValue={profile?.expertise}>
      {areas.map((a,i)=><option key={i} value={i}>{a[locale]}</option>)}
    </select></label>
    <label>{t('Availability','التفرغ')}<select name="availability" className={field} defaultValue={profile?.availability}>
      {availability.map((a,i)=><option key={i} value={i}>{a[locale]}</option>)}
    </select></label>
    <label>{t('Contributor type','نوع المساهم')}<select className={field} name="role" defaultValue={profile?.role??3}>
      {roles.map((x,i)=><option key={i} value={i}>{x[locale]}</option>)}</select></label>
    <label>{t('Hashtags and expertise tags','الوسوم والتخصصات')}<input className={field} name="tags" defaultValue={profile?.tags} maxLength={160}/></label>
    <label>{t('Collaboration interests','اهتمامات التعاون')}<input className={field} name="interests" defaultValue={profile?.interests} maxLength={160}/></label>
    <label>{t('Sponsorship preferences','تفضيلات الرعاية')}<input className={field} name="sponsorship" defaultValue={profile?.sponsorship} maxLength={160}/></label>
    <label><input type="checkbox" name="identityDemo" defaultChecked={profile?.identityDemo}/> {t('Simulate identity review','محاكاة مراجعة الهوية')}</label>
    <label><input type="checkbox" name="qualificationDemo" defaultChecked={profile?.qualificationDemo}/> {t('Simulate credential review','محاكاة مراجعة المؤهلات')}</label>
    <fieldset className="sm:col-span-2">
      <legend>{t('Select at least one topic','اختر موضوعًا واحدًا على الأقل')}</legend>
      <div className="mt-2 flex flex-wrap gap-3">{areas.map((a,i)=><label key={i} className="flex items-center gap-1">
        <input type="checkbox" checked={selected.includes(i)} onChange={e=>setSelected(e.target.checked?[...selected,i]:selected.filter(x=>x!==i))}/>{a[locale]}
      </label>)}</div>
    </fieldset>
    <label className="flex items-center gap-2 sm:col-span-2">
      <input type="checkbox" required/>{t('I voluntarily agree to list this profile in this workspace on this device.','أوافق طوعًا على إدراج هذا الملف في مساحة العمل على هذا الجهاز.')}
    </label>
    <Button type="submit" disabled={!selected.length}>{t('Save profile','حفظ الملف')}</Button>
  </form>
}