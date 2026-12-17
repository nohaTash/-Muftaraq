import type { Plugin } from 'vite'
import { existsSync,readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

const short = (id:string)=>id.split('/').pop()!
const clean = (url:string)=>/^https?:\/\//i.test(url)?url:''
export function paper(w:any) {
  const words:string[]=[]
  for(const [word,positions] of Object.entries(w.abstract_inverted_index??{})) {
    for(const n of positions as number[]) if(n<3000) words[n]=word
  }
  return {
    id:short(w.id),title:w.title||w.display_name||short(w.id),authors:w.authorships.map((a:any)=>a.author.display_name).join(', '),
    year:w.publication_year??0, abstract:words.join(' '), citations:w.cited_by_count??0,
    doi:w.doi??'',url:clean(w.primary_location?.landing_page_url??'')||clean(w.doi??'')||w.id,
    oa:!!w.open_access?.is_oa,topic:w.primary_topic?.display_name??'—',
    refs:(w.referenced_works as string[]??[]).map(short),related:(w.related_works as string[]??[]).map(short)
  }
}
type Paper=ReturnType<typeof paper>
async function request(url:URL,init?:RequestInit) {
  const r=await fetch(url,{...init,redirect:'error',signal:AbortSignal.timeout(15000)})
  if(!r.ok) throw new Error(String(r.status))
  return r.json()
}
export async function academic(params:Record<string,string>,key=''):Promise<Paper[]> {
  const url=new URL('https://api.openalex.org/works')
  url.search=new URLSearchParams({...params,per_page:'14'}).toString()
  if(key)url.searchParams.set('api_key',key)
  const body=await request(url)
  return body.results.map(paper)
}
export function research():Plugin {
  const cache=new Map<string,{time:number;items:any[]}>()
  const allowed=new Set<string>()
  let calls=0
  return {name:'studio-research',configureServer(server){
    const env=existsSync('.env')?parseEnv(readFileSync('.env','utf8')):{}
    let remaining=0,checked=0
    server.middlewares.use('/api/research',async(req,res)=>{
      const finish=(code:number,payload:unknown)=>{
        res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'})
        res.end(JSON.stringify(payload))
      }
      if(req.method!=='POST'||req.headers['content-type']!=='application/json'||
        !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(req.headers.origin??'')||
        req.headers.origin!=='http://'+req.headers.host) return finish(403,{})
      try {
        let raw=''
        for await(const chunk of req){raw+=chunk;if(raw.length>6000)return finish(413,{})}
        const {mode,q,scope,workspace}=JSON.parse(raw)
        if(typeof q!=='string'||!q.trim()||q.length>2000||typeof workspace!=='string')return finish(400,{})
        const hit=cache.get(raw)
        if(hit && Date.now()-hit.time<86400000)return finish(200,{...hit,cached:true})
        if(++calls>60)return finish(429,{})
        let items:any[]
        const oa=(p:Record<string,string>)=>academic(p,env.OPENALEX_API_KEY)
        if(mode==='papers'){
          const doi=q.trim().replace(/^(https?:\/\/(dx\.)?doi.org\/|doi:\s*)/i,'')
          items=await oa(/^10\.\d{4,9}\//.test(doi)?{filter:'doi:'+doi}:{search:q})
        }else if(mode==='expand' && /^W\d+$/.test(q)){
          const [work]=await oa({filter:'openalex:'+q})
          if(!work)return finish(404,{})
          const ids=[...work.refs.slice(0,8),...work.related.slice(0,6)]
          const connected=ids.length?await oa({filter:'openalex:'+ids.join('|')}):[]
          const citing=await oa({filter:'cites:'+q,sort:'cited_by_count:desc'})
          items=[work,...connected,...citing]
        }else if(mode==='web'||mode==='extract'){
          if(!env.TAVILY_API_KEY)return finish(401,{})
          const headers={Authorization:'Bearer '+env.TAVILY_API_KEY,'Content-Type':'application/json'}
          if(Date.now()-checked>300000){
            const usage=await request(new URL('https://api.tavily.com/usage'),{headers})
            remaining=Number(usage.account?.plan_limit)-Number(usage.account?.plan_usage)
            checked=Date.now()
          }
          if(!(remaining>=1))return finish(429,{})
          remaining--
          const extract=mode==='extract'
          if(extract&&!allowed.has(workspace+'|'+q))return finish(400,{})
          const domains:Record<string,string[]>={
            government:['gov','gov.sa','gov.uk','europa.eu','data.gov.ae'],
            institutions:['worldbank.org','oecd.org','who.int','unesco.org','un.org','imf.org'],
            articles:['reuters.com','bbc.com','nature.com','theconversation.com']
          }
          const body=extract?{urls:[q],extract_depth:'basic'}:{query:q,max_results:6,search_depth:'basic',include_answer:false,
            include_domains:domains[scope],topic:scope==='articles'?'news':'general'}
          const result=await request(new URL('https://api.tavily.com/'+(extract?'extract':'search')),{
            method:'POST',headers,body:JSON.stringify(body)})
          items=result.results.filter((r:any)=>clean(r.url)).map((r:any)=>{
            allowed.add(workspace+'|'+r.url)
            return {url:r.url,title:r.title||r.url,date:r.published_date||'',content:(r.raw_content||r.content||'').slice(0,12000)}
          })
        }else return finish(400,{})
        const entry={time:Date.now(),items}
        cache.set(raw,entry)
        finish(200,{...entry,cached:false})
      }catch(e){
        const code=Number((e as Error).message)
        finish([402,429,432,433].includes(code)?429:code===401?401:502,{})
      }
    })
  }}
}