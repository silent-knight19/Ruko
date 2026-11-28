import { exactObject,isMember,MAX_CONTEXT_BYTES,parseExtraction,PROVIDERS } from './contract';
import type { ContextExtraction,Provider } from './contract';
import { parseContextRequest,parseProviderOrder,TOTAL_CONTEXT_DEADLINE_MS } from './provider-policy';
import type { ContextRequest,ProviderFailure } from './provider-policy';
export type Capabilities={version:'1';enabled:boolean;mode:'disabled'|'synthetic-only'|'opt-in';providers:readonly Provider[]};
export const DISABLED:Capabilities={version:'1',enabled:false,mode:'disabled',providers:[]};
export type ClientResult={ok:true;provider:Provider;extraction:ContextExtraction}|{ok:false;error:ProviderFailure};
const ERRORS=['disabled','invalid','blocked','rate_limited','timeout','unavailable','invalid_output','unauthorized','cancelled'] as const;
export function parseCapabilities(value:unknown):Capabilities|null{
  if(!exactObject(value,['version','enabled','mode','providers'])||value.version!=='1'||typeof value.enabled!=='boolean')return null;
  if(value.enabled===false)return value.mode==='disabled'&&Array.isArray(value.providers)&&value.providers.length===0?DISABLED:null;
  const providers=parseProviderOrder(value.providers);
  if(value.mode==='opt-in'&&providers?.length===1&&providers[0]==='groq')return {version:'1',enabled:true,mode:'opt-in',providers};
  return value.mode==='synthetic-only'&&providers?{version:'1',enabled:true,mode:'synthetic-only',providers}:null;
}
function discard(response:Response){void response.body?.cancel().catch(()=>{});}
async function boundedJson(response:Response):Promise<unknown>{
  if(!response.body||!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')??'')){discard(response);throw Error('invalid response');}
  const length=response.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_CONTEXT_BYTES)){discard(response);throw Error('invalid response size');}
  const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let bytes=0,text='';
  try{
    for(;;){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>MAX_CONTEXT_BYTES)throw Error('response too large');text+=decoder.decode(chunk.value,{stream:true});}
    return JSON.parse(text+decoder.decode()) as unknown;
  }finally{void reader.cancel().catch(()=>{});reader.releaseLock();}
}
function abortable<T>(work:Promise<T>,signal:AbortSignal):Promise<T>{
  return new Promise((resolve,reject)=>{
    const cancel=()=>{signal.removeEventListener('abort',cancel);reject(Error('cancelled'));};
    signal.addEventListener('abort',cancel,{once:true});
    work.then(value=>{signal.removeEventListener('abort',cancel);if(signal.aborted)reject(Error('cancelled'));else resolve(value);},
      error=>{signal.removeEventListener('abort',cancel);reject(error);});
    if(signal.aborted)cancel();
  });
}
async function requestJson(path:'/api/context/capabilities'|'/api/context/extract',init:RequestInit,signal:AbortSignal,transport:typeof fetch){
  const pending=transport(path,{...init,signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'}).then(response=>{
    if(signal.aborted)void response.body?.cancel().catch(()=>{});
    return response;
  });
  const response=await abortable(pending,signal);
  if(response.redirected){discard(response);throw Error('redirected response');}
  if(response.status===404&&path==='/api/context/capabilities'){void response.body?.cancel().catch(()=>{});return {ok:false,value:DISABLED};}
  return {ok:response.ok,value:await abortable(boundedJson(response),signal)};
}
// Portable deadline: do not assume AbortSignal.any/timeout on older phones.
function deadlineFor(parent:AbortSignal,ms:number){
  const controller=new AbortController();
  let expired=false;
  const abort=()=>controller.abort();
  parent.addEventListener('abort',abort,{once:true});
  if(parent.aborted)abort();
  const timer=setTimeout(()=>{expired=true;abort();},ms);
  return {signal:controller.signal,expired:()=>expired,dispose:()=>{clearTimeout(timer);parent.removeEventListener('abort',abort);}};
}
export async function getCapabilities(parent:AbortSignal,transport:typeof fetch=fetch):Promise<Capabilities>{
  if(parent.aborted)return DISABLED;
  const deadline=deadlineFor(parent,2000),signal=deadline.signal;
  try{
    const response=await requestJson('/api/context/capabilities',{method:'GET',headers:{accept:'application/json'}},signal,transport);
    return !signal.aborted&&response.ok?parseCapabilities(response.value)??DISABLED:DISABLED;
  }catch{return DISABLED;}finally{deadline.dispose();}
}
export async function extractContext(request:ContextRequest,parent:AbortSignal,transport:typeof fetch=fetch):Promise<ClientResult>{
  const approved=parseContextRequest(request);
  if(!approved)return {ok:false,error:'invalid'};
  if(parent.aborted)return {ok:false,error:'cancelled'};
  const deadline=deadlineFor(parent,TOTAL_CONTEXT_DEADLINE_MS),signal=deadline.signal;
  try{
    const response=await requestJson('/api/context/extract',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify(approved)},signal,transport);
    if(signal.aborted)return {ok:false,error:parent.aborted?'cancelled':'timeout'};
    const value=response.value;
    if(!response.ok){
      return exactObject(value,['ok','error'])&&value.ok===false&&isMember(ERRORS,value.error)?{ok:false,error:value.error}:{ok:false,error:'unavailable'};
    }
    if(!exactObject(value,['ok','requestId','provider','extraction'])||value.ok!==true||value.requestId!==approved.requestId||
      !isMember(PROVIDERS,value.provider)||!approved.providerOrder.includes(value.provider))return {ok:false,error:'invalid_output'};
    const extraction=parseExtraction(value.extraction,approved.clauses);
    return extraction?{ok:true,provider:value.provider,extraction}:{ok:false,error:'invalid_output'};
  }catch{return {ok:false,error:parent.aborted?'cancelled':deadline.expired()?'timeout':'unavailable'};}finally{deadline.dispose();}
}
