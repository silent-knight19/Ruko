import { describe,expect,it,vi } from 'vitest';
import { extractFrom,ENDPOINTS,MODEL_IDS } from '../server/providers';
import type { Transport } from '../server/providers';
import { createContextService } from '../server/context-service';
import { preparePreview } from '../src/ai/privacy';
import { sanitize } from '../src/domain/sanitize';
const fixture='Unknown caller asked me to click a link';
const clauses=preparePreview(sanitize(fixture))!;
const candidate={clauseId:'c1',quote:'click a link',behavior:'SUSPICIOUS_LINK_REQUEST',actor:'CALLER',assertion:'AFFIRMED_REQUEST'};
const extraction={version:'1',candidates:[candidate]};
const raw=JSON.stringify(extraction);
const req={version:'1',requestId:'synthetic_request_01',clauses,consent:true,providerOrder:['groq','gemini']};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
const groq=(content=raw)=>json({choices:[{finish_reason:'stop',message:{content}}]});
const gemini=(text=raw)=>json({candidates:[{finishReason:'STOP',content:{role:'model',parts:[{text}]}}]});
const signal=()=>new AbortController().signal;
const config={enabled:true,keys:{groq:'fake-groq-key',gemini:'fake-gemini-key'},syntheticFixtures:[fixture]};
describe('provider adapters use fixed, private, bounded protocol',()=>{
  it('sends Groq static model/schema with key only in header and no request metadata',async()=>{
    const transport=vi.fn<Transport>().mockResolvedValue(groq());
    expect(await extractFrom('groq','fake-groq-key',clauses,signal(),transport)).toEqual({ok:true,extraction});
    const [url,init]=transport.mock.calls[0]!;
    expect(url).toBe(ENDPOINTS.groq);expect(init?.redirect).toBe('error');
    expect(init?.headers).toMatchObject({authorization:'Bearer fake-groq-key'});
    const body=JSON.parse(String(init?.body));
    expect(MODEL_IDS.groq).toBe('openai/gpt-oss-120b');expect(body.model).toBe(MODEL_IDS.groq);expect(body.max_completion_tokens).toBe(1200);
    expect(body.reasoning_effort).toBe('medium');expect(body.include_reasoning).toBe(false);
    expect(JSON.parse(body.messages[1].content)).toEqual({clauses});
    expect(body.tools).toBeUndefined();expect(String(init?.body)).not.toContain('fake-groq-key');
  });
  it('sends Gemini same approved clauses and fixed schema with key only in header',async()=>{
    const transport=vi.fn<Transport>().mockResolvedValue(gemini());
    expect(await extractFrom('gemini','fake-gemini-key',clauses,signal(),transport)).toEqual({ok:true,extraction});
    const [url,init]=transport.mock.calls[0]!;
    expect(url).toBe(ENDPOINTS.gemini);expect(init?.redirect).toBe('error');
    expect(init?.headers).toMatchObject({'x-goog-api-key':'fake-gemini-key'});
    const body=JSON.parse(String(init?.body));
    expect(JSON.parse(body.contents[0].parts[0].text)).toEqual({clauses});
    expect(body.generationConfig.maxOutputTokens).toBe(700);
    expect(body.tools).toBeUndefined();expect(String(init?.body)).not.toContain('fake-gemini-key');
  });
  it.each([[401,'unauthorized'],[403,'unauthorized'],[429,'rate_limited'],[503,'unavailable'],[408,'timeout'],[400,'invalid_output']])('classifies status %s without returning provider body',async(status,error)=>{
    for(const provider of ['groq','gemini'] as const){
      const transport=vi.fn<Transport>().mockResolvedValue(json({secret:'fake secret'},Number(status)));
      expect(await extractFrom(provider,'fake-key',clauses,signal(),transport)).toEqual({ok:false,error});
    }
  });
  it('rejects malformed, extra, ungrounded, truncated and non-JSON outputs',async()=>{
    for(const text of ['{',JSON.stringify({...extraction,risk:'SAFE'}),JSON.stringify({version:'1',candidates:[{...candidate,quote:'made up'}]})]){
      const transport=vi.fn<Transport>().mockResolvedValue(groq(text));
      expect(await extractFrom('groq','key',clauses,signal(),transport)).toEqual({ok:false,error:'invalid_output'});
    }
    const invalid=[
      json({choices:[{finish_reason:'length',message:{content:raw}}]}),
      json({choices:[{finish_reason:'stop',message:{content:raw,tool_calls:[{}]}}]}),
      new Response('x'.repeat(65537),{headers:{'content-type':'application/json'}}),
      new Response(raw,{headers:{'content-type':'text/html'}}),
      new Response('bad',{headers:{'content-type':'application/json'}})
    ];
    for(const response of invalid)expect(await extractFrom('groq','key',clauses,signal(),vi.fn<Transport>().mockResolvedValue(response))).toEqual({ok:false,error:'invalid_output'});
    expect(await extractFrom('gemini','key',clauses,signal(),vi.fn<Transport>().mockResolvedValue(json({promptFeedback:{blockReason:'SAFETY'}})))).toEqual({ok:false,error:'blocked'});
    expect(await extractFrom('gemini','key',clauses,signal(),vi.fn<Transport>().mockResolvedValue(json({candidates:[{finishReason:'STOP',content:{role:'model',parts:[{text:raw,functionCall:{}}]}}]})))).toEqual({ok:false,error:'invalid_output'});
  });
  it('rejects a malformed provider response promptly even if stream cancellation never settles',async()=>{
    const stream=new ReadableStream<Uint8Array>({cancel:()=>new Promise<void>(()=>{})});
    const invalid=new Response(stream,{headers:{'content-type':'text/html'}});
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),100);
    try{
      expect(await extractFrom('groq','key',clauses,controller.signal,vi.fn<Transport>().mockResolvedValue(invalid))).toEqual({ok:false,error:'invalid_output'});
    }finally{clearTimeout(timer);}
  });
  it('rejects redirected responses and never sends after abort',async()=>{
    const redirected=groq();Object.defineProperty(redirected,'redirected',{value:true});
    expect(await extractFrom('groq','key',clauses,signal(),vi.fn<Transport>().mockResolvedValue(redirected))).toEqual({ok:false,error:'invalid_output'});
    const controller=new AbortController();controller.abort();
    const transport=vi.fn<Transport>();
    expect(await extractFrom('groq','key',clauses,controller.signal,transport)).toEqual({ok:false,error:'cancelled'});
    expect(transport).not.toHaveBeenCalled();
  });
});
describe('private gateway service',()=>{
  it('default and missing key modes are off, capability never calls providers',async()=>{
    const transport=vi.fn<Transport>();
    for(const c of [{...config,enabled:false},{...config,keys:{}}]){
      const svc=createContextService(c,transport);
      expect(svc.capabilities()).toEqual({version:'1',enabled:false,mode:'disabled',providers:[]});
      expect(await svc.run(req,signal())).toEqual({ok:false,error:'disabled'});
    }
    expect(transport).not.toHaveBeenCalled();
  });
  it('only exact static synthetic snapshots can be transmitted; no client assertion or partial provider consent',async()=>{
    const transport=vi.fn<Transport>().mockResolvedValue(groq());
    const svc=createContextService(config,transport);
    expect(await svc.run({...req,synthetic:true},signal())).toEqual({ok:false,error:'invalid'});
    expect(await svc.run({...req,clauses:[{id:'c1',text:fixture+' now'}]},signal())).toEqual({ok:false,error:'blocked'});
    expect(await svc.run({...req,clauses:[{id:'c1',text:'Caller requested OTP 123456'}]},signal())).toEqual({ok:false,error:'invalid'});
    expect(await createContextService({...config,keys:{groq:'key'}},transport).run(req,signal())).toEqual({ok:false,error:'disabled'});
    expect(transport).not.toHaveBeenCalled();
    expect(await svc.run(req,signal())).toEqual({ok:true,requestId:req.requestId,provider:'groq',extraction});
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it('fallback reuses approved snapshot in explicit provider order, never parallel',async()=>{
    const transport=vi.fn<Transport>().mockResolvedValueOnce(json({},429)).mockResolvedValueOnce(gemini());
    const svc=createContextService(config,transport);
    expect(await svc.run(req,signal())).toEqual({ok:true,requestId:req.requestId,provider:'gemini',extraction});
    expect(transport.mock.calls.map(call=>call[0])).toEqual([ENDPOINTS.groq,ENDPOINTS.gemini]);
    const a=JSON.parse(String(transport.mock.calls[0]![1]?.body));
    const b=JSON.parse(String(transport.mock.calls[1]![1]?.body));
    expect(a.messages[1].content).toBe(b.contents[0].parts[0].text);
    const reverse=vi.fn<Transport>().mockResolvedValueOnce(json({},503)).mockResolvedValueOnce(groq());
    expect((await createContextService(config,reverse).run({...req,providerOrder:['gemini','groq']},signal())).ok).toBe(true);
    expect(reverse.mock.calls.map(call=>call[0])).toEqual([ENDPOINTS.gemini,ENDPOINTS.groq]);
  });
  it('never falls back on unauthorized, invalid response, no consent, or a single-provider choice',async()=>{
    for(const response of [json({},401),groq('not JSON'),json({choices:[{finish_reason:'content_filter',message:{}}]})]){
      const transport=vi.fn<Transport>().mockResolvedValue(response);
      expect((await createContextService(config,transport).run(req,signal())).ok).toBe(false);
      expect(transport).toHaveBeenCalledTimes(1);
    }
    const transport=vi.fn<Transport>().mockResolvedValue(json({},429));
    expect(await createContextService(config,transport).run({...req,providerOrder:['groq']},signal())).toEqual({ok:false,error:'rate_limited'});
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it('caps actual attempts globally and opens circuit after repeated transient failure',async()=>{
    const transport=vi.fn<Transport>().mockImplementation(async()=>groq());
    const svc=createContextService(config,transport,()=>1000);
    for(let i=0;i<6;i++)expect((await svc.run({...req,providerOrder:['groq']},signal())).ok).toBe(true);
    expect(await svc.run(req,signal())).toEqual({ok:false,error:'rate_limited'});
    expect(transport).toHaveBeenCalledTimes(6);
    const failures=vi.fn<Transport>().mockImplementation(async()=>json({},503));
    const other=createContextService(config,failures,()=>1000);
    for(let i=0;i<4;i++)await other.run({...req,providerOrder:['groq']},signal());
    expect(failures).toHaveBeenCalledTimes(3);
  });
  it('does not await a transport that ignores a cancelled signal',async()=>{
    const transport=vi.fn<Transport>().mockImplementation(()=>new Promise(()=>{}));
    const controller=new AbortController();
    const pending=createContextService(config,transport).run(req,controller.signal);
    controller.abort();
    expect(await pending).toEqual({ok:false,error:'cancelled'});
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it('caps concurrent requests and releases slots after client cancellation',async()=>{
    const transport=vi.fn<Transport>().mockImplementation((_url,init)=>new Promise((_,reject)=>init?.signal?.addEventListener('abort',()=>reject(Error('aborted')),{once:true})));
    const svc=createContextService(config,transport);
    const one=new AbortController(),two=new AbortController();
    const p=svc.run(req,one.signal),q=svc.run(req,two.signal);
    expect(await svc.run(req,signal())).toEqual({ok:false,error:'rate_limited'});
    one.abort();two.abort();
    expect(await p).toEqual({ok:false,error:'cancelled'});expect(await q).toEqual({ok:false,error:'cancelled'});
    expect(transport).toHaveBeenCalledTimes(2);
    transport.mockResolvedValue(groq());
    expect((await svc.run(req,signal())).ok).toBe(true);
  });
});

describe('operator-attested local Groq narrative mode',()=>{
  const real={...req,clauses:[{id:'c1',text:fixture+' today'}],providerOrder:['groq']};
  it('requires independent ZDR configuration and explicit consent; never sends real text to Gemini',async()=>{
    const transport=vi.fn<Transport>().mockResolvedValue(groq());
    expect(await createContextService(config,transport).run(real,signal())).toEqual({ok:false,error:'blocked'});
    const svc=createContextService({...config,groqZdrConfirmed:true},transport);
    expect(svc.capabilities()).toEqual({version:'1',enabled:true,mode:'opt-in',providers:['groq']});
    expect(await svc.run({...real,consent:false},signal())).toEqual({ok:false,error:'invalid'});
    for(const order of [['gemini'],['groq','gemini']])expect(await svc.run({...real,providerOrder:order},signal())).toEqual({ok:false,error:'blocked'});
    expect(await svc.run({...real,clauses:[{id:'c1',text:'My account number is 123456789'}]},signal())).toEqual({ok:false,error:'invalid'});
    expect(transport).not.toHaveBeenCalled();
    expect(await svc.run(real,signal())).toEqual({ok:true,requestId:req.requestId,provider:'groq',extraction});
    expect(transport.mock.calls.map(c=>c[0])).toEqual([ENDPOINTS.groq]);
  });
});
