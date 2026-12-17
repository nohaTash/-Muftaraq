import { DEMO_WORKSPACE_ID } from '@/data/seed/studioDemo'
import type { Profile } from '../studio/connect/directory'

export type Audience='public'|'media'
export type Visibility='public'|'media'|'anonymous'
export const publicationKey='muftaraq:portal:WS-DEMO:discovery:v1'
export const publicKey=publicationKey+':public'
export const releaseKey=publicationKey+':accepted'
export type Releases=Record<string,{name?:string;title?:string}>
export interface Listing {
  visibility:Visibility
  profile:Profile
}

function permitted(workspace:string,audience:Audience){
  if(workspace!==DEMO_WORKSPACE_ID || !['media','public'].includes(audience))return
  const raw=localStorage.getItem(audience==='public'?publicKey:publicationKey)
  if(!raw)return
  const listing=JSON.parse(raw) as Listing
  if(!['public','media','anonymous'].includes(listing.visibility)||listing.visibility==='media'&&audience!=='media')return
  return listing
}
export function search_contributors(workspace:string,audience:Audience,query=''){
  const p=permitted(workspace,audience)?.profile
  if(!p)return []
  const approved=[p.tags,p.title.ar,p.title.en,p.discussion.ar,p.discussion.en,p.name.ar,p.name.en]
  return approved.join(' ').toLowerCase().includes(query.trim().toLowerCase())?[p]:[]
}
export function get_permitted_contributor_profile(workspace:string,audience:Audience,id:string){
  return search_contributors(workspace,audience).find(p=>p.id===id)
}
export function match_contributors_to_topic(workspace:string,audience:Audience,topic:number){
  return search_contributors(workspace,audience).filter(p=>p.topics.includes(topic))
}
export function check_availability(workspace:string,id:string){
  const p=get_permitted_contributor_profile(workspace,'media',id)
  return !!p?.canInvite && p.availability!==2
}
export function prepare_invitation(workspace:string,id:string,project:string){
  if(!project||!check_availability(workspace,id))throw Error('Invitation unavailable')
  return {guest:id,project}
}
export function releasedFields(workspace:string,id:string,invitation:string){
  const listing=permitted(workspace,'media')
  if(listing?.profile.id!==id)return
  const releases:Releases=JSON.parse(localStorage.getItem(releaseKey)??'{}')
  return Object.hasOwn(releases,invitation)?releases[invitation]:undefined
}
export function indexable(workspace:string,audience:Audience){
  return search_contributors(workspace,audience).map(({id,expertise,topics,years,tags})=>({id,expertise,topics,years,tags}))
}