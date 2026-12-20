import { Blob as NodeBlob } from 'node:buffer'
import {empty,type Segment} from '@/features/studio/episode/types'
import {ready,publish,original,historyFor,validGraph,type Publication} from '@/features/studio/episode/storage'
import {unique} from '@/features/studio/episode/Network'
import snapshot from '@/features/studio/episode/snapshot.json'

const first:Segment={id:'a',start:0,end:2,text:'Transcript',concept:'Topic',url:'',relation:'',next:'',branch:'',anchor:''}
const draft={...empty,objective:'Objective',brief:'Brief',rights:'Licensed',media:'recording',review:'Reviewed',segments:[first]}
it('deduplicates by ID and DOI and retains real cached edges',()=>{
  const p=snapshot[0]
  expect(unique([p,{...p,doi:''},{...p,id:'other',doi:p.doi.toUpperCase()}])).toHaveLength(1)
  expect(snapshot.length).toBe(21)
  expect(p.refs.length).toBeGreaterThan(0)
  expect(p.related.length).toBeGreaterThan(0)
  expect(snapshot.some(x=>x.refs.includes(p.id))).toBe(true)
})
it('rejects cycles, missing return anchors, overlap and unresolved citations',()=>{
  const b={...first,id:'b',start:2,end:4,next:'c'}
  const c={...first,id:'c',start:4,end:6}
  const a={...first,next:'c',branch:'b',anchor:'c'}
  expect(validGraph([a,b,c],6)).toBe(true)
  expect(validGraph([{...a,anchor:''},b,c],6)).toBe(false)
  expect(validGraph([a,{...b,next:'a'},c],6)).toBe(false)
  expect(validGraph([a,{...b,start:1},c],6)).toBe(false)
  expect(ready({...draft,segments:[{...first,url:'absent'}]},6)).toBe(false)
  expect(ready({...draft,rights:' '},6)).toBe(false)
  expect(ready(draft,1)).toBe(false)
})
it('keeps episode originals and publication snapshots isolated and append-only',async()=>{
  const blob=new NodeBlob(['abc']) as unknown as Blob
  await original('ws:a',blob)
  expect((await original('ws:a',new NodeBlob(['edited']) as unknown as Blob))?.size).toBe(3)
  expect(await original('ws:b')).toBeUndefined()
  const version:Publication={id:'unique',key:'ws:a',draft,approved:true,original:blob,signature:'v1',date:'2026-12-16',
    project:{id:'a',workspaceId:'ws',stage:'idea',priority:'normal',title:'episode',description:'',dueDate:null,createdAt:'',updatedAt:''},guests:[]}
  await expect(publish({...version,approved:false},10)).rejects.toThrow()
  await publish(version,10)
  await expect(publish(version,10)).rejects.toBeDefined()
  expect(await historyFor('ws:b')).toHaveLength(0)
  expect(await historyFor('ws:a')).toHaveLength(1)
})