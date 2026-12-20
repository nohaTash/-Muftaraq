import { promisify } from '@/services/db/database'
import type { Draft,Segment } from './types'
import type { StudioProject } from '@/types/studio'
import type { Profile } from '../connect/directory'

export interface Publication {
  id:string; key:string; date:string; draft:Draft; project:StudioProject; guests:Profile[]
  signature:string; original:Blob; approved:boolean
}
export function validGraph(rows:Segment[],duration:number){
  if(!rows.length||!Number.isFinite(duration))return false
  const ids=new Map(rows.map((s,i)=>[s.id,i]))
  const reachable=new Set([rows[0].id])
  for(const [i,s] of rows.entries()){
    if(!s.text.trim()||!s.concept.trim()||!(s.start>=0&&s.end>s.start&&s.end<=duration)||!reachable.has(s.id))return false
    if(i&&rows[i-1].end>s.start)return false
    if(s.relation&&(!ids.has(s.relation)||s.relation===s.id))return false
    if(s.branch&&(!s.anchor||!s.next||s.branch===s.next||!(ids.get(s.anchor)!>ids.get(s.branch)!)))return false
    if(s.anchor&&!s.branch)return false
    for(const target of [s.next,s.branch,s.anchor].filter(Boolean)){
      if(!(ids.get(target)!>i))return false
      reachable.add(target)
    }
  }
  return true
}
export function ready(d:Draft,duration:number){
  return !!(d.rights.trim()&&d.review.trim()&&d.brief.trim()&&d.objective.trim()&&d.media&&
    validGraph(d.segments,duration)&&d.numbers.every(n=>n.check==='verified'&&d.sources.some(s=>s.url===n.url))&&
    d.segments.every(s=>!s.url||d.sources.some(x=>x.url===s.url)))
}
const db=()=>{
  const req=indexedDB.open('muftaraq-studio-episodes',1)
  req.onupgradeneeded=()=>{
    req.result.createObjectStore('originals')
    req.result.createObjectStore('versions',{keyPath:'id'}).createIndex('episode','key')
  }
  return promisify(req)
}
export async function original(id:string,blob?:Blob){
  const connection=await db()
  try{
    const store=connection.transaction('originals',blob?'readwrite':'readonly').objectStore('originals')
    const saved=await promisify(store.get(id)) as Blob|undefined
    if(!saved&&blob)await promisify(store.add(blob,id))
    return saved??blob
  }finally{connection.close()}
}
export async function historyFor(key:string):Promise<Publication[]>{
  const connection=await db()
  try{return await promisify(connection.transaction('versions').objectStore('versions').index('episode').getAll(key))}
  finally{connection.close()}
}
export async function publish(version:Publication,duration:number){
  if(!version.approved||!ready(version.draft,duration)||!version.original.size)throw Error('Incomplete')
  const connection=await db()
  try{
    const tx=connection.transaction('versions','readwrite')
    tx.objectStore('versions').add(version)
    await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??new Error('Version could not be added'))})
  }finally{connection.close()}
}