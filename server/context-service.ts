import { preparePreview } from '../src/ai/privacy';
import { sanitize } from '../src/domain/sanitize';
import { parseContextRequest,mayFallback,permittedProvider,SERVER_CONTEXT_DEADLINE_MS } from '../src/ai/provider-policy';
import type { ProviderFailure,ProviderMode } from '../src/ai/provider-policy';
import { PROVIDERS } from '../src/ai/contract';
import type { ContextExtraction,Provider } from '../src/ai/contract';
import { extractFrom } from './providers';
import type { ProviderResult,Transport } from './providers';

export type ServiceResult={ok:true;requestId:string;provider:Provider;extraction:ContextExtraction}|{ok:false;error:ProviderFailure};
export interface ServiceConfig {
  readonly enabled:boolean;readonly keys:Readonly<Partial<Record<Provider,string>>>;
  readonly syntheticFixtures:readonly string[];
  readonly groqZdrConfirmed?:boolean;
}
const failure=(error:ProviderFailure):ServiceResult=>({ok:false,error});
const MINUTE=60000,DAY=86400000;
export function createContextService(config:ServiceConfig,transport:Transport=fetch,clock=()=>performance.now()){
  // Default: server-owned fictional inputs only. Local opt-in Groq mode
  // requires separate operator attestation of ZDR; never infer it from a key.
  const keys={groq:config.keys.groq??'',gemini:config.keys.gemini??''};
  const real=Boolean(config.enabled&&keys.groq&&config.groqZdrConfirmed===true);
  const modes:Record<Provider,ProviderMode>={groq:config.enabled&&keys.groq?(real?'opt-in':'synthetic-only'):'disabled',gemini:config.enabled&&keys.gemini&&!real?'synthetic-only':'disabled'};
  const synthetic=new Set<string>();
  for(const text of config.syntheticFixtures){
    const preview=preparePreview(sanitize(text));
    if(preview)synthetic.add(JSON.stringify(preview));
  }
  const circuit:Record<Provider,{failures:number;until:number}>={groq:{failures:0,until:0},gemini:{failures:0,until:0}};
  let calls:number[]=[],inFlight=0;
  function capabilities(){
    return {version:'1' as const,enabled:PROVIDERS.some(p=>modes[p]!=='disabled'),mode:real?'opt-in' as const:PROVIDERS.some(p=>modes[p]!=='disabled')?'synthetic-only' as const:'disabled' as const,
      providers:PROVIDERS.filter(p=>modes[p]!=='disabled')};
  }
  async function run(value:unknown,disconnected:AbortSignal):Promise<ServiceResult>{
    const request=parseContextRequest(value);
    if(!request)return failure('invalid');
    if(disconnected.aborted)return failure('cancelled');
    if(!capabilities().enabled)return failure('disabled');
    const verified=synthetic.has(JSON.stringify(request.clauses));
    if(!verified&&(!real||request.providerOrder.length!==1||request.providerOrder[0]!=='groq'))return failure('blocked');
    // Reject the entire request if either selected provider is not enabled.
    if(request.providerOrder.some((_,i)=>!permittedProvider(request.providerOrder,i,modes,verified)))return failure('disabled');
    if(inFlight>=2)return failure('rate_limited');
    inFlight++;
    const started=clock(),deadline=AbortSignal.timeout(SERVER_CONTEXT_DEADLINE_MS);
    const overall=AbortSignal.any([deadline,disconnected]);
    const remaining=()=>SERVER_CONTEXT_DEADLINE_MS-(clock()-started);
    async function attempt(provider:Provider,budget:number):Promise<ProviderResult>{
      if(overall.aborted)return {ok:false,error:disconnected.aborted?'cancelled':'timeout'};
      const now=clock(),state=circuit[provider];
      if(state.until>now)return {ok:false,error:'unavailable'};
      calls=calls.filter(t=>now-t<DAY);
      if(calls.length>=100||calls.filter(t=>now-t<MINUTE).length>=6)return {ok:false,error:'rate_limited'};
      calls.push(now);
      const timeout=AbortSignal.timeout(Math.max(1,Math.floor(budget)));
      const signal=AbortSignal.any([overall,timeout]);
      const result=await extractFrom(provider,keys[provider],request!.clauses,signal,transport);
      if(disconnected.aborted)return {ok:false,error:'cancelled'};
      const resolved:ProviderResult=signal.aborted?{ok:false,error:'timeout'}:result;
      if(resolved.ok){state.failures=0;state.until=0;}
      else if(resolved.error==='unavailable'||resolved.error==='timeout'||resolved.error==='rate_limited'){
        if(++state.failures>=3){state.until=clock()+MINUTE;state.failures=0;}
      }
      return resolved;
    }
    try{
      const primary=request.providerOrder[0]!;
      let provider=primary,result=await attempt(primary,request.providerOrder.length===2?2300:SERVER_CONTEXT_DEADLINE_MS);
      if(!result.ok&&!overall.aborted&&mayFallback(result.error,remaining(),request,modes,verified)){
        provider=request.providerOrder[1]!;
        result=await attempt(provider,remaining());
      }
      if(overall.aborted)return failure(disconnected.aborted?'cancelled':'timeout');
      return result.ok?{ok:true,requestId:request.requestId,provider,extraction:result.extraction}:failure(result.error);
    }catch{return failure(disconnected.aborted?'cancelled':overall.aborted?'timeout':'unavailable');}
    finally{inFlight--;}
  }
  return {capabilities,run};
}
