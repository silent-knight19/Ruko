import { exactObject,isMember,MAX_CONTEXT_BYTES,PROVIDERS,utf8 } from './contract';
import type { ApprovedClause,Provider } from './contract';
import { validateApprovedClauses } from './privacy';
export type ProviderMode='disabled'|'synthetic-only'|'opt-in';
export type ProviderFailure='disabled'|'invalid'|'blocked'|'rate_limited'|'timeout'|'unavailable'|'invalid_output'|'unauthorized'|'cancelled';
export interface ContextRequest {
  readonly version:'1';readonly requestId:string;readonly clauses:readonly ApprovedClause[];
  readonly consent:true;readonly providerOrder:readonly Provider[];
}
export const TOTAL_CONTEXT_DEADLINE_MS=4000;
export const SERVER_CONTEXT_DEADLINE_MS=3500;
export function parseProviderOrder(value:unknown):readonly Provider[]|null{
  if(!Array.isArray(value)||value.length<1||value.length>2)return null;
  const order:Provider[]=[];
  for(const v of value){if(!isMember(PROVIDERS,v)||order.includes(v))return null;order.push(v);}
  return order;
}
export function parseContextRequest(value:unknown):ContextRequest|null{
  if(!exactObject(value,['version','requestId','clauses','consent','providerOrder'])||value.version!=='1'||value.consent!==true||
    typeof value.requestId!=='string'||!/^[A-Za-z0-9_-]{16,64}$/.test(value.requestId))return null;
  const clauses=validateApprovedClauses(value.clauses),providerOrder=parseProviderOrder(value.providerOrder);
  if(!clauses||!providerOrder)return null;
  const request:ContextRequest={version:'1',requestId:value.requestId,clauses,consent:true,providerOrder};
  return utf8(JSON.stringify(request))<=MAX_CONTEXT_BYTES?request:null;
}
/** User must have approved this ordered pair; no new provider or payload on failure.
 * Synthetic status must be server-verified against frozen inputs, not client claimed.
 */
export function permittedProvider(order:readonly Provider[],index:number,modes:Readonly<Record<Provider,ProviderMode>>,serverVerifiedSynthetic:boolean):Provider|null{
  const p=order[index];
  if(!p||!isMember(PROVIDERS,p))return null;
  const mode=modes[p];
  return mode==='opt-in'||mode==='synthetic-only'&&serverVerifiedSynthetic?p:null;
}
export function mayFallback(failure:ProviderFailure,remainingMs:number,request:ContextRequest,modes:Readonly<Record<Provider,ProviderMode>>,serverVerifiedSynthetic:boolean):boolean{
  return (failure==='rate_limited'||failure==='unavailable'||failure==='timeout')&&Number.isFinite(remainingMs)&&remainingMs>=500&&
    request.providerOrder.length===2&&permittedProvider(request.providerOrder,1,modes,serverVerifiedSynthetic)!==null;
}
