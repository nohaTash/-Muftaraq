import { DEMO_WORKSPACE_ID } from '@/data/seed/studioDemo'

const copy = (en: string, ar: string) => ({ en, ar })
export const topics = [
  copy('Sports','الرياضة'), copy('Life experiences','تجارب الحياة'), copy('Psychology','علم النفس'),
  copy('Technology','التقنية'), copy('Education','التعليم'), copy('Business','الأعمال'),
]
const programs = [copy('Beyond the Finish','بعد خط النهاية'), copy('Inner Compass','البوصلة الداخلية'), copy('Tomorrow’s Workshop','ورشة الغد')]
  .map((name,i) => ({ id: 'program-'+i, name }))
const episodes = [
  copy('The first marathon','الماراثون الأول'), copy('Inside the locker room','داخل غرفة الملابس'),
  copy('A new city at forty','مدينة جديدة في الأربعين'), copy('Starting again','البداية من جديد'),
  copy('The attention budget','ميزانية الانتباه'), copy('Under pressure','تحت الضغط'),
  copy('Household robots','روبوتات المنزل'), copy('Your digital footprint','بصمتك الرقمية'),
  copy('A classroom outdoors','فصل في الهواء الطلق'), copy('Learning by making','التعلم بالممارسة'),
  copy('From stall to store','من بسطة إلى متجر'), copy('A family succession','تعاقب الأجيال في الشركة'),
].map((title,i) => ({
  id: 'episode-'+i, title, topic: Math.floor(i/2), minutes: 22 + (i*7)%24,
  programId: programs[[0,0,0,1,1,1,2,2,1,2,2,0][i]].id,
}))

// Primary and adjacent topic, relevant airtime in minutes, editorial question,
// episode pitch, and a historical source for each pitch.
const briefs = [
  [0,2,4,copy('Race anxiety','قلق السباق'),copy('The ten minutes before the starting gun','الدقائق العشر قبل انطلاق السباق'),copy('A sprinter’s voice diary','يوميات عدّاء صوتية')],
  [1,5,6,copy('Career changes','تغيير المسار المهني'),copy('Leaving a salary to open a bakery','من الوظيفة إلى افتتاح مخبز'),copy('The first shop lease','أول عقد إيجار للمحل')],
  [2,3,3,copy('Digital fatigue','الإرهاق الرقمي'),copy('Seven evenings without notifications','سبع أمسيات بلا إشعارات'),copy('The first smartphone at home','أول هاتف ذكي في المنزل')],
  [3,4,5,copy('Classroom privacy','خصوصية الصف'),copy('Who owns a student’s digital work?','من يملك أعمال الطالب الرقمية؟'),copy('The school computer lab','معمل الحاسوب المدرسي')],
  [4,1,2,copy('Adult learning','تعليم الكبار'),copy('Returning to school at fifty','العودة إلى الدراسة في الخمسين'),copy('Night school interviews','لقاءات المدرسة المسائية')],
  [5,3,7,copy('Online retail','التجارة الإلكترونية'),copy('Counting the cost of a first online order','حساب تكلفة أول طلب إلكتروني'),copy('A merchant’s order book','دفتر طلبات تاجر')],
  [0,5,2,copy('Club funding','تمويل الأندية'),copy('How a neighborhood team pays for a season','كيف يموّل فريق الحي موسمه؟'),copy('The volunteer club treasurer','أمين صندوق النادي المتطوع')],
  [2,4,3,copy('Exam stress','توتر الاختبارات'),copy('The night before finals, told by two generations','ليلة الاختبار برواية جيلين'),copy('Letters from exam week','رسائل من أسبوع الاختبارات')],
] as const

export function generate() {
  let seed = 417
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296)
  const gaps = briefs.map(([topic,related,minutes,name],i) => ({
    id:'gap-'+i, topic, related, minutes, name, episodeId:episodes[2*topic + i%2].id,
  }))
  const opportunities = gaps.map((gap,i) => ({id:'idea-'+i, gapId:gap.id, title:briefs[i][4]}))
  const archive = opportunities.map((idea,i) => ({
    id:'archive-'+i, year:2002+3*i, title:briefs[i][5], episodeId:gaps[i].episodeId, ideaId:idea.id,
    reuse: [copy('Open with an archive clip','افتتاح بمقطع أرشيفي'),copy('Compare then and now','مقارنة الماضي بالحاضر'),copy('Record a follow-up interview','تسجيل مقابلة متابعة')][i%3],
  }))
  const sessions = Array.from({length:1200},(_,i) => {
    const day = Math.floor(28 * Math.sqrt(random()))
    const pick = random()
    const topic = [0.16,0.28,0.53,0.74,0.88,1].findIndex(limit => pick < limit)
    const episode = episodes[2*topic + Number(random() > .55)]
    const choices = gaps.filter(g => g.topic === topic)
    const request = random() < [.67,.48,.78,.56,.72,.45][topic] ? choices[Number(choices.length > 1 && random() > .62)] : undefined
    const progress = Math.min(100, Math.ceil(100 * random() ** .62) + (i%4)*9)
    return {id:'session-'+i, listener:Math.floor(random()*480), episodeId:episode.id,
      date:new Date(Date.UTC(2026,10,day+1)).toISOString().slice(0,10), progress,
      seconds: Math.round(episode.minutes*60*progress/100), requestId:request?.id ?? null}
  })
  return {workspaceId:DEMO_WORKSPACE_ID, topics, programs, episodes, gaps, opportunities, archive, sessions}
}
export type Dataset = ReturnType<typeof generate>

export function loadDemo(workspace: string) {
  if (workspace !== DEMO_WORKSPACE_ID) throw new Error('Demo only')
  const key = 'muftaraq:WS-DEMO:intelligence:v1'
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Dataset | null
    if (saved?.workspaceId === workspace && saved.sessions.length === 1200 && saved.gaps.length === 8) return saved
  } catch { /* Rebuild the deterministic snapshot when storage is unavailable. */ }
  const data = generate()
  try { localStorage.setItem(key, JSON.stringify(data)) } catch { /* Same seed on next visit. */ }
  return data
}

export function rank(data: Dataset) {
  return data.opportunities.map(idea => {
    const gap = data.gaps.find(g => g.id === idea.gapId)!
    const source = data.archive.find(a => a.ideaId === idea.id)!
    const episode = data.episodes.find(e => e.id === gap.episodeId)!
    const program = data.programs.find(p => p.id === episode.programId)!
    const pool = data.sessions.filter(s => data.episodes.some(e => e.id === s.episodeId && e.topic === gap.topic))
    const requests = pool.filter(s => s.requestId === gap.id).length
    const demand = Math.round(100*requests/pool.length)
    const coverage = Math.round(100*gap.minutes/data.episodes.filter(e => e.topic === gap.topic).reduce((n,e)=>n+e.minutes,0))
    const interest = Math.round(100*pool.length/data.sessions.length)
    const score = Math.round(.5*demand + .3*(100-coverage) + .2*interest)
    return {idea,gap,source,episode,program,requests,total:pool.length,demand,coverage,interest,score}
  }).sort((a,b)=>b.score-a.score || b.requests-a.requests)
}
export type Row = ReturnType<typeof rank>[number]

/** Listening stats for a period, optionally narrowed to one topic (index) or one episode (id). */
export function summarize(data:Dataset, start:string, end:string, topic:number, episodeId:string|null = null) {
  const counts = data.topics.map(()=>0)
  const days = new Map<string,number>()
  for(let d=1;d<=28;d++) {
    const date = '2026-11-'+String(d).padStart(2,'0')
    if(date>=start && date<=end) days.set(date,0)
  }
  const sessions = data.sessions.filter(s=>{
    const index = data.episodes.find(e=>e.id===s.episodeId)!.topic
    if (!days.has(s.date) || (topic>=0 && topic!==index) || (episodeId && s.episodeId!==episodeId)) return false
    counts[index]++
    days.set(s.date,days.get(s.date)!+1)
    return true
  })
  const retention = [0,25,50,75,100].map(point=>Math.round(100*sessions.filter(s=>s.progress>=point).length/(sessions.length||1)))
  return {counts,days,retention,count:sessions.length,listeners:new Set(sessions.map(s=>s.listener)).size,
    hours:(sessions.reduce((sum,s)=>sum+s.seconds,0)/3600).toFixed(1)}
}