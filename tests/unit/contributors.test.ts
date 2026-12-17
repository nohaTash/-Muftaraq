import {fields,parseContributor,owner,saveOwner,respond} from '@/features/contributors/repository'
import {search_contributors,get_permitted_contributor_profile,match_contributors_to_topic,check_availability,prepare_invitation,indexable,releasedFields,publicKey,publicationKey} from '@/features/contributors/access'
import {readDirectory,writeDirectory,keyFor} from '@/features/studio/connect/directory'
import {simulated} from '@/features/contributors/verification'

const w='WS-DEMO'
const row={...Object.fromEntries(fields.map(key=>[key,'private-'+key])),id:'portal-sample',expertise:2,topics:[0,2],availability:0,years:7}
const profile={...parseContributor(row),active:true,invitations:true}
it('validates imported IDs and topics, drops unknown fields and resets all consent',()=>{
  const parsed=parseContributor({...profile,credential:'forbidden'})
  expect(parsed).not.toHaveProperty('credential')
  expect(parsed.active||parsed.invitations||parsed.shareTags).toBe(false)
  expect(()=>parseContributor({...row,topics:[88]})).toThrow()
  expect(()=>parseContributor({...row,id:'invalid'})).toThrow()
})
it('separates audiences, approvals, search data and workspaces',()=>{
  saveOwner(profile)
  expect(localStorage.getItem(publicKey)).toBeNull()
  expect(search_contributors(w,'public')).toEqual([])
  expect(search_contributors('WS-001','media')).toEqual([])
  expect(get_permitted_contributor_profile(w,'media',profile.id)?.name.en).toBe(profile.name)
  expect(match_contributors_to_topic(w,'media',2)).toHaveLength(1)
  expect(match_contributors_to_topic(w,'media',5)).toHaveLength(0)
  expect(prepare_invitation(w,profile.id,'episode').guest).toBe(profile.id)
  saveOwner({...profile,visibility:'public'})
  expect(search_contributors(w,'public')).toHaveLength(1)
  saveOwner({...profile,visibility:'anonymous'})
  for(const key of [publicKey,publicationKey])expect(localStorage.getItem(key)).not.toContain('private-')
  expect(search_contributors(w,'media','private')).toEqual([])
  expect(JSON.stringify(indexable(w,'media'))).not.toContain('private-')
  saveOwner({...profile,visibility:'anonymous',invitations:false})
  expect(check_availability(w,profile.id)).toBe(false)
  expect(()=>prepare_invitation(w,profile.id,'episode')).toThrow()
  saveOwner({...profile,active:false})
  expect(search_contributors(w,'media')).toEqual([])
  expect(owner()?.id).toBe(profile.id)
})
it('limits post-acceptance disclosure to that invitation and supports revocation',()=>{
  const p={...profile,visibility:'anonymous' as const,permissions:{one:{name:true,title:false}}}
  saveOwner(p)
  const data=readDirectory(w)
  data.invitations=['one','two'].map(id=>({id,guest:p.id,status:0,date:'',note:'',project:id}))
  writeDirectory(w,data)
  expect(releasedFields(w,p.id,'one')).toBeUndefined()
  respond(p,'one',1)
  respond(p,'two',2)
  expect(releasedFields(w,p.id,'one')).toEqual({name:p.name})
  expect(releasedFields(w,p.id,'two')).toBeUndefined()
  expect(releasedFields('WS-001',p.id,'one')).toBeUndefined()
  for(const key of [keyFor(w),publicKey,publicationKey])expect(localStorage.getItem(key)).not.toContain('private-')
  expect(()=>respond(p,'two',1)).toThrow()
  saveOwner({...p,permissions:{}})
  expect(releasedFields(w,p.id,'one')).toEqual({})
})
it('accepts only simulated identities and rejects expired challenges',async()=>{
  await expect(simulated.begin('invalid' as 'DEMO-SA')).rejects.toThrow()
  const c=await simulated.begin('DEMO-INTL')
  expect(await simulated.resolve({...c,deadline:0},true)).toBe('expired')
  expect(await simulated.resolve(c,false)).toBe('rejected')
  expect(await simulated.resolve(c,true)).toBe('accepted')
})