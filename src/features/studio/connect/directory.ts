import {search_contributors} from '../../contributors/access'
import { DEMO_WORKSPACE_ID } from '@/data/seed/studioDemo'
import { topics } from '../intelligence/model'

const pair = (en:string, ar:string) => ({en,ar})
export const areas = [...topics, pair('Healthcare','الرعاية الصحية')]
export const availability = [pair('Available','متاح الآن'),pair('By arrangement','بالتنسيق المسبق'),pair('Unavailable','غير متاح')]
export const states = [pair('Pending','قيد الانتظار'),pair('Accepted','مقبولة'),pair('Declined','مرفوضة'),pair('Cancelled','ملغاة')]

type Label = ReturnType<typeof pair>
export interface Profile {
  portal?:boolean;canInvite?:boolean;bio?:string;formats?:string
  id:string
  name:Label
  title:Label
  qualification:Label
  discussion:Label
  languages:Label
  expertise:number
  topics:number[]
  years:number
  availability:number
  role?:number
  tags?:string
  interests?:string
  sponsorship?:string
  identityDemo?:boolean
  qualificationDemo?:boolean
  fictional:boolean
}

const bilingual = pair('Arabic, English','العربية، الإنجليزية')
const arabic = pair('Arabic','العربية')
const french = pair('Arabic, French','العربية، الفرنسية')
function guest(id:number,name:Label,title:Label,qualification:Label,discussion:Label,languages:Label,expertise:number,topics:number[],years:number,availability:number):Profile {
  return {id:'demo-guest-'+id,name,title,qualification,discussion,languages,expertise,topics,years,availability,fictional:true}
}

const samples = [
  guest(1,pair('Lina Sabri','لينا صبري'),pair('Running coach','مدربة جري'),pair('MSc in sport science','ماجستير علوم الرياضة'),pair('Race routines and performance anxiety','روتين السباق وقلق الأداء'),bilingual,0,[0,2],12,0),
  guest(2,pair('Omar Naser','عمر ناصر'),pair('Community club director','مدير نادٍ مجتمعي'),pair('Diploma in sports administration','دبلوم الإدارة الرياضية'),pair('Club sponsorship and youth leagues','رعاية الأندية ودوريات الناشئين'),arabic,0,[0,5],16,1),
  guest(3,pair('Maha Rawi','مها راوي'),pair('Cognitive psychologist','باحثة في علم النفس المعرفي'),pair('PhD in cognitive psychology','دكتوراه علم النفس المعرفي'),pair('Digital fatigue and attention','الإرهاق الرقمي والانتباه'),bilingual,2,[2,3],9,0),
  guest(4,pair('Samir Jaber','سمير جابر'),pair('School counselor','مرشد طلابي'),pair('MA in counseling','ماجستير الإرشاد النفسي'),pair('Exam stress and family expectations','ضغط الاختبارات وتوقعات الأسرة'),french,2,[2,4],14,1),
  guest(5,pair('Hala Najdi','هالة نجدي'),pair('Oral historian','باحثة تاريخ شفوي'),pair('MA in social history','ماجستير التاريخ الاجتماعي'),pair('Moving cities and rebuilding community','الانتقال بين المدن وبناء العلاقات'),arabic,1,[1,4],18,0),
  guest(6,pair('Yazan Fadel','يزن فاضل'),pair('Baker and career mentor','خبّاز ومرشد مهني'),pair('Professional baking diploma','دبلوم الخَبز المهني'),pair('Leaving office work for a family bakery','من العمل المكتبي إلى مخبز عائلي'),bilingual,1,[1,5],6,0),
  guest(7,pair('Dima Faris','ديما فارس'),pair('Adult learning designer','مصممة برامج تعليم الكبار'),pair('MEd in curriculum design','ماجستير تصميم المناهج'),pair('Returning to study after a career break','العودة للدراسة بعد انقطاع مهني'),french,4,[4,1],11,0),
  guest(8,pair('Tariq Amri','طارق عامري'),pair('Rehabilitation specialist','أخصائي تأهيل'),pair('BSc in physiotherapy','بكالوريوس العلاج الطبيعي'),pair('Life after a sports injury','الحياة بعد الإصابة الرياضية'),bilingual,6,[6,0,1],8,1),
  guest(9,pair('Noura Halim','نورة حليم'),pair('Community health researcher','باحثة صحة مجتمعية'),pair('Master of Public Health','ماجستير الصحة العامة'),pair('Sleep habits and screen time','عادات النوم ووقت الشاشة'),arabic,6,[6,2,3],5,2),
  guest(10,pair('Rami Bashir','رامي بشير'),pair('Privacy engineer','مهندس خصوصية'),pair('MSc in information systems','ماجستير نظم المعلومات'),pair('Classroom platforms and student data','منصات التعليم وبيانات الطلاب'),bilingual,3,[3,4],10,0),
  guest(11,pair('Reem Anwar','ريم أنور'),pair('Commerce product designer','مصممة منتجات التجارة الرقمية'),pair('BSc in interaction design','بكالوريوس تصميم التفاعل'),pair('Accessible online storefronts','سهولة استخدام المتاجر الإلكترونية'),french,3,[3,5],4,0),
  guest(12,pair('Fahad Rida','فهد رضا'),pair('Small business adviser','مستشار منشآت صغيرة'),pair('MBA in operations','ماجستير إدارة الأعمال والعمليات'),pair('First orders and delivery costs','الطلبات الأولى وتكاليف التوصيل'),bilingual,5,[5,3],19,1),
]

export type Invitation = {episodeTitle?:string;brief?:string;id:string;guest:string;project:string;note:string;status:number;date:string}
export type Directory = {
  profiles:Profile[]
  shortlist:string[]
  invitations:Invitation[]
  links:{guest:string;project:string}[]
}

export const keyFor = (workspace:string) => 'muftaraq:connect:v1:'+workspace

export function readDirectory(workspace:string):Directory {
  const stored = localStorage.getItem(keyFor(workspace))
  const data:Directory=stored?JSON.parse(stored):{profiles:workspace===DEMO_WORKSPACE_ID?samples:[],shortlist:[],invitations:[],links:[]}
  return {...data,profiles:[...search_contributors(workspace,'media'),...data.profiles.filter(p=>!p.portal)]}
}
export function writeDirectory(workspace:string,data:Directory){
  localStorage.setItem(keyFor(workspace),JSON.stringify({...data,profiles:data.profiles.filter(p=>!p.portal)}))
}
export function matches(p:Profile, query:string, expertise:string, topic:string, years:string, available:string) {
  const searchable = [p.name,p.title,p.discussion,p.qualification,p.languages,areas[p.expertise],...p.topics.map(i=>areas[i])]
    .flatMap(label=>[label.en,label.ar]).concat(p.tags??'',p.interests??'',p.sponsorship??'').join(' ').toLowerCase()
  return searchable.includes(query.trim().toLowerCase()) && (!expertise || p.expertise===+expertise) &&
    (!topic || p.topics.includes(+topic)) && p.years>=Number(years) && (!available || p.availability===+available)
}
export const roles=[pair('Expert','خبير'),pair('Researcher','باحث'),pair('Creator','صانع محتوى'),pair('Independent contributor','مساهم مستقل'),pair('Brand representative','ممثل علامة تجارية')]