export type Challenge={number:number;deadline:number;international:boolean}
export interface VerificationProvider {
  begin(demoId:'DEMO-SA'|'DEMO-INTL'):Promise<Challenge>
  resolve(challenge:Challenge,approve:boolean):Promise<'accepted'|'rejected'|'expired'>
}
export const simulated:VerificationProvider={
  async begin(id){
    if(id!=='DEMO-SA'&&id!=='DEMO-INTL')throw Error('Demo only')
    return {number:10+Math.floor(Math.random()*90),deadline:Date.now()+60000,international:id==='DEMO-INTL'}
  },
  async resolve(challenge,approve){
    if(Date.now()>=challenge.deadline)return 'expired'
    return approve?'accepted':'rejected'
  }
}