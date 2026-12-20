import {useState,useEffect} from 'react'
import {Button} from '@/components/ui/Button'
import {field,useLanguage} from '../studio/connect/ProfileForm'
import {simulated,type Challenge} from './verification'

export function Verify({done,back}:{done:(international:boolean)=>void;back:()=>void}){
  const {t}=useLanguage()
  const [challenge,set]=useState<Challenge>()
  const [state,change]=useState<'ready'|'waiting'|'rejected'|'expired'>('ready')
  const [now,tick]=useState(Date.now())
  useEffect(()=>{
    if(state!=='waiting'||!challenge)return
    const timer=setInterval(()=>{
      tick(Date.now())
      if(Date.now()>=challenge.deadline)change('expired')
    },500)
    return ()=>clearInterval(timer)
  },[state,challenge])
  async function start(international=false){
    set(await simulated.begin(international?'DEMO-INTL':'DEMO-SA'))
    tick(Date.now());change('waiting')
  }
  async function answer(accept:boolean){
    if(!challenge)return
    const result=await simulated.resolve(challenge,accept)
    if(result==='accepted')done(challenge.international)
    else change(result)
  }
  return <div className="mx-auto grid max-w-lg gap-5">
    <h1 className="text-h2 font-semibold">{t('Identity simulation','محاكاة التحقق من الهوية')}</h1>
    <p>{t('MUFTARAQ demo. No government connection. Never enter real IDs or codes.','عرض مُفترق التجريبي غير متصل بنفاذ أو بأي جهة حكومية. لا تدخل هوية أو رمزًا حقيقيًا.')}</p>
    {state==='ready'?<>
      <label>{t('National ID / residency number','رقم الهوية الوطنية / الإقامة')}<input className={field} dir="ltr" readOnly value="DEMO-SA" autoComplete="off"/></label>
      <Button onClick={()=>start()}>{t('Start simulation','بدء المحاكاة')}</Button>
      <Button className="whitespace-normal" variant="secondary" onClick={()=>start(true)}>{t('International contributor without Saudi ID','مساهم دولي بدون هوية سعودية أو إقامة')}</Button>
    </>:state==='waiting'&&challenge?<>
      <div className="rounded-md bg-accent-soft p-5 text-center">
        <p>{challenge.international?t('International demo','محاكاة دولية'):t('Simulated challenge','رقم التحدي التجريبي')}</p>
        <strong className="my-3 block text-5xl">{challenge.number}</strong>
        <p>{Math.max(0,Math.ceil((challenge.deadline-now)/1000))} {t('seconds','ثانية')}</p>
      </div>
      <div className="flex gap-3"><Button onClick={()=>answer(true)}>{t('Simulate approval','محاكاة القبول')}</Button>
        <Button variant="secondary" onClick={()=>answer(false)}>{t('Simulate rejection','محاكاة الرفض')}</Button></div>
    </>:<>
      <p role="status">{state==='expired'?t('Challenge expired','انتهت المهلة'):t('Request rejected','رُفض الطلب')}</p>
      <Button onClick={()=>start(challenge?.international)}>{t('Retry','إعادة المحاولة')}</Button>
    </>}
    <Button variant="ghost" onClick={back}>{t('Back','رجوع')}</Button>
  </div>
}