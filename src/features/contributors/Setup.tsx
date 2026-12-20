import {useState,type FormEvent} from 'react'
import {Button} from '@/components/ui/Button'
import {areas,availability} from '../studio/connect/directory'
import {field,useLanguage} from '../studio/connect/ProfileForm'
import {fields,type Owner} from './repository'

import type {Visibility} from './access'

export function Setup({prior,international,save,back}:{prior:Owner|null;international:boolean;save:(o:Owner)=>void;back:()=>void}){
  const {locale,t}=useLanguage()
  const labels=[
    t('Display name','اسم العرض'),t('Professional title','المسمى المهني'),t('Biography','نبذة شخصية'),
    t('Educational qualifications','المؤهلات التعليمية'),t('Field of study','مجال الدراسة'),t('Professional or lived experience','الخبرة المهنية أو الحياتية'),
    t('Specializations and expertise','التخصصات والخبرات'),t('Achievements','الإنجازات'),t('Certifications','الشهادات'),
    t('Research interests','الاهتمامات البحثية'),t('Hashtags','الوسوم'),t('Languages','اللغات'),t('Location','الموقع'),
    t('Preferred formats','صيغ المشاركة المفضلة'),t('Previous media appearances','المشاركات الإعلامية السابقة')]
  const [visibility,set]=useState<Visibility>(prior?.visibility??'media')
  const [topics,choose]=useState(prior?.topics??[])
  const [error,warn]=useState('')
  const required=['name','title','specialties']
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const values=Object.fromEntries(fields.map(k=>[k,String(form.get(k)??'').trim()])) as Pick<Owner,typeof fields[number]>
    if(!topics.length||required.some(k=>!String(form.get(k)).trim()))return warn(t('Complete starred fields and select a topic.','أكمل الحقول المطلوبة واختر موضوعًا.'))
    if(Object.values(values).some(v=>/@|https?:|(?:\p{Nd}[\s-]*){8}/iu.test(v)))return warn(t('Remove contact details, IDs and links.','احذف معلومات الاتصال وأرقام الهوية والروابط.'))
    const next:Owner={...values,id:prior?.id??'portal-'+crypto.randomUUID(),international,visibility,topics,
      expertise:Number(form.get('expertise')),years:Number(form.get('years')),availability:Number(form.get('availability')),
      permissions:prior?.permissions??{},
      active:prior?.active??true,invitations:form.has('invitations'),shareTags:form.has('shareTags')}
    save(next)
  }
  return <form onSubmit={submit} className="grid gap-5">
    <h1 className="text-h2 font-semibold">{t('Professional profile','الملف المهني')}</h1>
    <p>{t('Use fictional details only. No academic degree required. Starred fields are required.','استخدم بيانات خيالية فقط. المؤهل الأكاديمي اختياري. الحقول المميزة بنجمة مطلوبة.')}</p>
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((key,i)=><label key={key}>{labels[i]} {required.includes(key)&&'*'}
        <input className={field} name={key} maxLength={key==='bio'?800:180} defaultValue={prior?.[key]} required={required.includes(key)}
          placeholder={key==='tags'?t('#education #writing','#تعليم #كتابة'):key==='formats'?t('Podcast, panel, interview','بودكاست، ندوة، مقابلة'):''}/>
      </label>)}
      <label>{t('Years of experience','سنوات الخبرة')} *<input className={field} name="years" defaultValue={prior?.years??0} min={0} max={90} type="number" required/></label>
      <label>{t('Main field','المجال الأساسي')}<select className={field} name="expertise" defaultValue={prior?.expertise??0}>{areas.map((x,i)=><option key={i} value={i}>{x[locale]}</option>)}</select></label>
      <label>{t('Availability','التفرغ')}<select className={field} name="availability" defaultValue={prior?.availability??0}>{availability.map((x,i)=><option key={i} value={i}>{x[locale]}</option>)}</select></label>
    </div>
    <fieldset><legend>{t('Discussion topics','موضوعات النقاش')} *</legend>
      <div className="mt-2 flex flex-wrap gap-4">{areas.map((x,i)=><label key={i}>
        <input type="checkbox" checked={topics.includes(i)} onChange={e=>choose(e.target.checked?[...topics,i]:topics.filter(v=>v!==i))}/> {x[locale]}
      </label>)}</div>
    </fieldset>
    <fieldset className="grid gap-3 rounded-md bg-elevated p-4">
      <label>{t('Profile visibility','ظهور الملف')}
        <select name="visibility" className={field} value={visibility} onChange={e=>set(e.target.value as Visibility)}>
          <option value="media">{t('Authorized media organizations only','الجهات الإعلامية المصرح لها فقط')}</option>
          <option value="public">{t('Public profile','ملف عام')}</option>
          <option value="anonymous">{t('Anonymous discovery','الاكتشاف المجهول')}</option>
        </select>
      </label>
      <p className="text-small">{visibility==='anonymous'?t('Only field, selected topics, years and availability appear publicly and in Studio.','يظهر للعامة والاستوديو المجال والمواضيع المختارة وسنوات الخبرة والتفرغ فقط.'):
        t('Shares name, title, bio, field, topics, years, expertise, qualifications, interests, languages, formats and availability with the selected audience.','تشارك الاسم والمسمى والنبذة والمجال والمواضيع والسنوات والتخصصات والمؤهلات والاهتمامات واللغات والصيغ والتفرغ مع الجمهور المحدد.')}</p>
      <label><input type="checkbox" name="shareTags" defaultChecked={prior?.shareTags}/> {t('Also list and index my hashtags. Avoid identifying tags.','إظهار وسومي وإتاحتها للبحث أيضًا. تجنب الوسوم التي تكشف هويتك.')}</label>
      <label><input type="checkbox" name="invitations" defaultChecked={prior?.invitations}/> {t('Allow simulated invitations','السماح بالدعوات التجريبية')}</label>
      <label><input type="checkbox" name="consent" required/> {t('I consent to local storage and discovery under these settings.','أوافق على التخزين المحلي والاكتشاف وفق هذه الإعدادات.')}</label>
    </fieldset>
    {error&&<p role="alert">{error}</p>}
    <div className="flex gap-2"><Button type="submit">{t('Save profile','حفظ الملف')}</Button><Button variant="ghost" onClick={back}>{t('Cancel','إلغاء')}</Button></div>
  </form>
}