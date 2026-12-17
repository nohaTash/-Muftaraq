import {DEMO_WORKSPACE_ID as demo} from '@/data/seed/studioDemo'
import {areas,readDirectory,writeDirectory,type Invitation,type Profile} from '../studio/connect/directory'
import {publicationKey,publicKey,releaseKey,type Releases,type Listing,type Visibility} from './access'

const ownerKey='muftaraq:portal:WS-DEMO:owner:v1'
export const fields=['name','title','bio','qualification','study','experience','specialties','achievements','certifications','interests','tags','languages','location','formats','appearances'] as const
export type Owner=Record<typeof fields[number],string>&{
  id:string; expertise:number; topics:number[]; years:number; availability:number
  visibility:Visibility; invitations:boolean; active:boolean; shareTags:boolean
  permissions:Record<string,{name:boolean;title:boolean}>;international:boolean
}
export function hasProfile(){return localStorage.getItem(ownerKey)!==null}
export function owner():Owner|null{
  return JSON.parse(localStorage.getItem(ownerKey)??'null')
}

const label=(value:string)=>({ar:value,en:value})
export function projectProfile(o:Owner):Profile {
  const masked=o.visibility==='anonymous'
  const topicNames={ar:o.topics.map(i=>areas[i].ar).join('، '),en:o.topics.map(i=>areas[i].en).join(', ')}
  return {
    id:o.id,portal:true,fictional:false,canInvite:o.active&&o.invitations&&o.availability!==2,
    name:masked?{en:'Anonymous contributor',ar:'مساهم مجهول'}:label(o.name),
    title:masked?areas[o.expertise]:label(o.title),
    discussion:masked?topicNames:label(o.specialties),
    qualification:label(masked?'':o.qualification),languages:label(masked?'':o.languages),
    expertise:o.expertise,topics:o.topics,years:o.years,availability:o.availability,
    tags:o.shareTags?o.tags:'',identityDemo:true,qualificationDemo:false,
    ...(masked?{}:{interests:o.interests,bio:o.bio,formats:o.formats})
  }
}
export function saveOwner(o:Owner){
  const {invitations}=readDirectory(demo)
  const releases:Releases={}
  for(const i of invitations)if(i.guest===o.id&&i.status===1){
    releases[i.id]={...(o.permissions[i.id]?.name?{name:o.name}:{}),...(o.permissions[i.id]?.title?{title:o.title}:{})}
  }
  // Fail closed on quota errors or withdrawal. Never copy the owner record to Studio.
  localStorage.removeItem(releaseKey)
  localStorage.removeItem(publicKey)
  localStorage.removeItem(publicationKey)
  localStorage.setItem(ownerKey,JSON.stringify(o))
  if(o.active){
    const listing:Listing={profile:projectProfile(o),visibility:o.visibility}
    localStorage.setItem(publicationKey,JSON.stringify(listing))
    if(o.visibility!=='media')localStorage.setItem(publicKey,JSON.stringify(listing))
    localStorage.setItem(releaseKey,JSON.stringify(releases))
  }
}
export function received(id:string):Invitation[]{
  return readDirectory(demo).invitations.filter(i=>i.guest===id)
}
export function respond(o:Owner,id:string,status:1|2){
  const data=readDirectory(demo)
  const target=data.invitations.find(i=>i.id===id&&i.guest===o.id&&i.status===0)
  if(!target||owner()?.id!==o.id||!o.active)throw Error('Unavailable')
  target.status=status
  writeDirectory(demo,data)
  saveOwner(o)
}

// Validate a single record before any future unified dataset import. Imported
// profiles remain unpublished until the owner opts in.
export function parseContributor(input:unknown):Owner{
  const row=input as Partial<Owner>
  const topic=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&!!areas[n]
  if(!row||typeof row.id!=='string'||!/^portal-[a-z0-9-]{1,64}$/i.test(row.id)||
    !fields.every(k=>typeof row[k]==='string'&&row[k].length<=800)||
    !row.name?.trim()||!row.title?.trim()||!row.specialties?.trim()||
    !Array.isArray(row.topics)||!row.topics.length||!row.topics.every(topic)||!topic(row.expertise)||
    !Number.isInteger(row.years)||Number(row.years)<0||Number(row.years)>90||![0,1,2].includes(row.availability!))throw Error('Invalid contributor')
  return {...Object.fromEntries(fields.map(k=>[k,row[k]])),id:row.id,expertise:row.expertise,topics:row.topics,years:row.years,
    availability:row.availability,visibility:'media',invitations:false,active:false,shareTags:false,permissions:{},international:false} as Owner
}