import type { paper } from '../../../../server/research'
export type Paper=ReturnType<typeof paper>
export type Finding={title:string;url:string;content:string;date:string}
export type Source=Finding & {paper?:Paper;check?:string}
export interface ResearchProvider<T> { search(query:string):Promise<T[]> }
export interface EvidenceRetriever {retrieve(query:string, sources:Source[]):Promise<Source[]>}
export interface BriefAssistant {suggest(context:Source[],objective:string):Promise<{text:string;references:string[]}>}
export type Evidence={value:string;unit:string;period:string;scope:string;url:string;kind:string;check:string}
export type Segment={id:string;start:number;end:number;text:string;concept:string;url:string;relation:string;next:string;branch:string;anchor:string}
export type Draft={objective:string;topic:string;brief:string;questions:string;notes:string;conflicts:string;rights:string;review:string;visibility:string;media:string;sources:Source[];numbers:Evidence[];segments:Segment[]}
export const empty:Draft={objective:'',topic:'',brief:'',questions:'',notes:'',conflicts:'',rights:'',review:'',visibility:'internal',media:'',sources:[],numbers:[],segments:[]}
