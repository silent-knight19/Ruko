import {describe,expect,it,vi} from 'vitest';
import {initialIncident,incidentReducer as reduce,revisionToken,effectiveAnalysis,incidentGuidance,incidentAudioPlan,canUseContext} from '../src/app/incident';
import {analyze} from '../src/domain/analyze';
import {sanitize} from '../src/domain/sanitize';
import {ContextOwnership} from '../src/ai/ownership';
import {getCapabilities,extractContext} from '../src/ai/client';
import {preparePreview} from '../src/ai/privacy';
import type {IncidentState} from '../src/app/incident';
import type {ContextRequest} from '../src/ai/provider-policy';
function typed(text='Someone sent a link'):IncidentState{
  const s=reduce(initialIncident(),{type:'set-call-status',status:'inactive'}),sanitized=sanitize(text);
  return reduce(s,{type:'describe',token:revisionToken(s),source:'typed',sanitized,analysis:analyze(sanitized)!});
}
const offer=(s:IncidentState)=>reduce(s,{type:'offer-context-link',token:revisionToken(s)});
const reply=(s:IncidentState,answer:'yes'|'no'|'unknown')=>reduce(s,{type:'answer-context-link',token:revisionToken(s),answer});
const clauses=preparePreview(sanitize('Someone sent a link'))!;
const req:ContextRequest={version:'1',requestId:'synthetic_request_01',clauses,consent:true,providerOrder:['groq','gemini']};
const extraction={version:'1',candidates:[{clauseId:'c1',quote:'sent a link',behavior:'SUSPICIOUS_LINK_REQUEST',actor:'CALLER',assertion:'AFFIRMED_REQUEST'}]};
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
describe('AI incident lifecycle and monotonic context',()=>{
  it('requires a reserved current question and explicit yes; does not mutate local analysis or harm',()=>{
    const s=typed();expect(canUseContext(s)).toBe(true);
    expect(reply(s,'yes')).toBe(s);
    const proposed=offer(s);
    expect(effectiveAnalysis(proposed)?.risk).toBe('UNCLEAR');
    const answered=reply(proposed,'yes');
    expect(effectiveAnalysis(answered)?.risk).toBe('POSSIBLY_SCAM');
    expect(answered.description?.analysis).toBe(s.description?.analysis);
    expect(incidentGuidance(answered).harm.modules).toEqual([]);
    expect(incidentGuidance(answered).linkAdvice).toBe(true);
    expect(incidentAudioPlan(answered)).toEqual([]);
    expect(incidentAudioPlan(reduce(answered,{type:'replay'}))).toEqual(['verdict_ps','stop_first','play_generic']);
    expect(canUseContext(answered)).toBe(false);
  });
  it('no or unknown consumes the single clarification without lowering risk',()=>{
    for(const answer of ['no','unknown'] as const){
      const s=reply(offer(typed('Unknown caller asked me to click a link')),answer);
      expect(effectiveAnalysis(s)?.risk).toBe('POSSIBLY_SCAM');expect(offer(s)).toBe(s);
    }
  });
  it('rejects stale proposal and answer after all invalidating transitions',()=>{
    const s=offer(typed()),token=revisionToken(s);
    for(const event of [{type:'reset'},{type:'external-handoff'},{type:'navigate',screen:'input'},{type:'visibility',visible:false},
      {type:'set-call-status',status:'active'},{type:'emergency'},{type:'start-recognition'},{type:'answer-harm',kind:'loss',answer:'yes'}] as const){
      const next=reduce(s,event);
      expect(reduce(next,{type:'answer-context-link',token,answer:'yes'})).toBe(next);
      expect(next.description?.context?.confirmedLink).not.toBe(true);
    }
  });
  it('blocks urgent, active, fictional and existing clarification paths',()=>{
    const s=typed();
    const example=reduce(s,{type:'describe',token:revisionToken(s),source:'scenario',sanitized:s.description!.sanitized,analysis:s.description!.analysis});
    for(const item of [example,reduce(s,{type:'set-call-status',status:'active'}),reduce(s,{type:'emergency'}),typed('Caller asked for my bank OTP'),typed('Police ne video call kiya')])
      expect(offer(item)).toBe(item);
  });
  it('prioritizes unresolved exposure over optional AI even when no urgent module exists',()=>{
    const s=typed(),d=s.description!;
    const masked:IncidentState={...s,description:{...d,sanitized:{text:'[masked]',masks:[{kind:'banking-secret',span:{start:0,end:8}}]}}};
    expect(incidentGuidance(masked).harm.modules).toEqual([]);
    expect(incidentGuidance(masked).offerExposureQuestion).toBe(true);
    expect(canUseContext(masked)).toBe(false);
    expect(offer(masked)).toBe(masked);
    expect(canUseContext(reduce(masked,{type:'answer-harm',kind:'credential',answer:'no'}))).toBe(true);
  });
  it('retains accepted context across navigation, clears on explicit edit',()=>{
    const s=reply(offer(typed()),'yes'),moved=reduce(s,{type:'external-handoff'});
    expect(effectiveAnalysis(moved)?.risk).toBe('POSSIBLY_SCAM');
    const sanitized=sanitize('Bank KYC reminder');
    const edited=reduce(moved,{type:'describe',source:'typed',token:revisionToken(moved),sanitized,analysis:analyze(sanitized)!});
    expect(edited.description?.context).toBeUndefined();expect(effectiveAnalysis(edited)?.risk).toBe('UNCLEAR');
  });
});
describe('AI ownership and exact same-origin client',()=>{
  it('cancels stale tokens, rejects duplicate sends, caps three per incident',()=>{
    const owner=new ContextOwnership(),r={sessionId:1,revision:1};
    const a=owner.open(r)!;
    const b=owner.open(r)!;expect(a.signal.aborted).toBe(true);expect(owner.send(a.token,r)).toBeNull();
    expect(owner.send(b.token,r)).toBe(b.signal);expect(owner.send(b.token,r)).toBeNull();
    owner.cancel(a.token);expect(b.signal.aborted).toBe(false);
    owner.invalidate();expect(b.signal.aborted).toBe(true);expect(owner.open(r)).toBeNull();
    for(const revision of [2,3]){const token={sessionId:1,revision},x=owner.open(token)!;expect(owner.send(x.token,token)).not.toBeNull();}
    expect(owner.open({sessionId:1,revision:4})).toBeNull();expect(owner.open({sessionId:2,revision:0})).not.toBeNull();
  });
  it('rejects stale session/revision opens without replacing the current owner',()=>{
    const owner=new ContextOwnership(),r={sessionId:2,revision:3},a=owner.open(r)!;
    expect(owner.open({sessionId:1,revision:99})).toBeNull();
    expect(owner.open({sessionId:2,revision:2})).toBeNull();
    expect(owner.open({sessionId:NaN,revision:0})).toBeNull();
    expect(a.signal.aborted).toBe(false);
    expect(owner.send(a.token,r)).not.toBeNull();
  });
  it('treats missing/invalid capabilities as disabled and never performs provider calls',async()=>{
    const signal=new AbortController().signal;
    for(const res of [new Response('',{status:404}),response({version:'1',enabled:true,mode:'opt-in',providers:['gemini']}),response({version:'1',enabled:true,mode:'synthetic-only',providers:['groq','groq']})]){
      const transport=vi.fn<typeof fetch>().mockResolvedValue(res);expect((await getCapabilities(signal,transport)).enabled).toBe(false);
      expect(transport.mock.calls[0]?.[0]).toBe('/api/context/capabilities');
    }
  });
  it('sends exact approved snapshot and rejects stale request ID, unapproved provider, extra fields and quote',async()=>{
    const signal=new AbortController().signal,valid={ok:true,requestId:req.requestId,provider:'gemini',extraction};
    const transport=vi.fn<typeof fetch>().mockResolvedValue(response(valid));
    expect(await extractContext(req,signal,transport)).toEqual({ok:true,provider:'gemini',extraction});
    const [url,init]=transport.mock.calls[0]!;
    expect(url).toBe('/api/context/extract');expect(JSON.parse(String(init?.body))).toEqual(req);expect(init?.credentials).toBe('omit');expect(init?.redirect).toBe('error');
    for(const value of [{...valid,requestId:'different_request_01'},{...valid,provider:'xai'},{...valid,extra:'raw'}, {...valid,extraction:{...extraction,candidates:[{...extraction.candidates[0],quote:'invented'}]}}]){
      expect(await extractContext(req,signal,vi.fn<typeof fetch>().mockResolvedValue(response(value)))).toEqual({ok:false,error:'invalid_output'});
    }
    expect(await extractContext({...req,providerOrder:['groq']},signal,vi.fn<typeof fetch>().mockResolvedValue(response(valid)))).toEqual({ok:false,error:'invalid_output'});
  });
  it('enforces a bounded portable deadline even with a non-cooperating fetch',async()=>{
    vi.useFakeTimers();
    try{
      const transport=vi.fn<typeof fetch>().mockImplementation(()=>new Promise(()=>{}));
      const pending=extractContext(req,new AbortController().signal,transport);
      await vi.advanceTimersByTimeAsync(4000);
      expect(await pending).toEqual({ok:false,error:'timeout'});
      expect(vi.getTimerCount()).toBe(0);
    }finally{vi.useRealTimers();}
  });
  it('bounds cancellation even if fetch ignores abort',async()=>{
    const controller=new AbortController(),transport=vi.fn<typeof fetch>().mockImplementation(()=>new Promise(()=>{}));
    const result=extractContext(req,controller.signal,transport);
    controller.abort();expect(await result).toEqual({ok:false,error:'cancelled'});
  });
});
