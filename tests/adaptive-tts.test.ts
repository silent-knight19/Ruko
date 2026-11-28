import { describe,it,expect,vi } from 'vitest';
import { speechDevicePolicy,routeReviewedSpeech } from '../src/audio/device-policy';
import { ReviewedSpeechCache,VerifiedModelCache,sha256 } from '../src/audio/public-cache';
import { encodeKokoroWav } from '../src/audio/kokoro-contract';
import type { SpeechDevicePolicy } from '../src/audio/device-policy';
const pcm=()=>encodeKokoroWav(new Float32Array(4800).fill(.1));
const part={clip:'stop_first',segment:0} as const;
describe('conservative adaptive speech policy',()=>{
  it('prefers capable desktops, but avoids initial model loading on typical phones and constrained devices',()=>{
    const laptop={hardwareConcurrency:8,deviceMemory:8,userAgent:'Macintosh'};
    expect(speechDevicePolicy(laptop,true,true,true)).toEqual({prefer:'local',allowLocal:true});
    expect(speechDevicePolicy({hardwareConcurrency:4,userAgent:'Macintosh'},true,true,true).prefer).toBe('local');
    expect(speechDevicePolicy({hardwareConcurrency:8,deviceMemory:4,userAgent:'Android'},true,true,true)).toEqual({prefer:'cloud',allowLocal:true});
    expect(speechDevicePolicy({hardwareConcurrency:8,userAgent:'iPhone'},true,true,true).prefer).toBe('cloud');
    expect(speechDevicePolicy({hardwareConcurrency:8,deviceMemory:2,userAgent:'Android'},true,true,true)).toEqual({prefer:'cloud',allowLocal:false});
    expect(speechDevicePolicy({...laptop,connection:{saveData:true}},true,true,true).prefer).toBe('cloud');
    expect(speechDevicePolicy(laptop,false,true,true)).toEqual({prefer:'cloud',allowLocal:false});
    expect(speechDevicePolicy(laptop,true,false,true)).toEqual({prefer:'cloud',allowLocal:false});
    expect(speechDevicePolicy(laptop,true,true,false).prefer).toBe('cloud');
    expect(speechDevicePolicy({hardwareConcurrency:2,userAgent:'Windows'},true,true,true).prefer).toBe('cloud');
  });
  function ports(values:{browser?:boolean;server?:boolean;local?:boolean;cloud?:boolean;available?:boolean}={}){
    const order:string[]=[];const wav=pcm();
    const check=(name:string,hit:boolean|undefined)=>vi.fn(async()=>{order.push(name);return hit?wav:null;});
    const p={browser:check('browser',values.browser),server:check('server',values.server),local:vi.fn(async(fallback:boolean)=>{order.push('local:'+fallback);return values.local?wav:null;}),cloud:check('cloud',values.cloud),cloudAvailable:vi.fn(async()=>{order.push('available');return values.available??true;})};
    return {p,order};
  }
  const local:SpeechDevicePolicy={prefer:'local',allowLocal:true},cloud:SpeechDevicePolicy={prefer:'cloud',allowLocal:true};
  it('browser cache wins on every device, without even a gateway availability call',async()=>{
    for(const policy of [local,cloud,{prefer:'cloud',allowLocal:false} as const]){
      const {p,order}=ports({browser:true});expect((await routeReviewedSpeech(policy,p))?.source).toBe('browser');expect(order).toEqual(['browser']);
    }
  });
  it('checks server cache without synthesis, then local, then cloud if local fails',async()=>{
    const hit=ports({server:true});expect((await routeReviewedSpeech(local,hit.p))?.source).toBe('server');expect(hit.order).toEqual(['browser','available','server']);
    const cold=ports({local:true,cloud:true});expect((await routeReviewedSpeech(local,cold.p))?.source).toBe('kokoro');expect(cold.order).toEqual(['browser','available','server','local:true']);
    const fail=ports({cloud:true});expect((await routeReviewedSpeech(local,fail.p))?.source).toBe('deepgram');expect(fail.order).toEqual(['browser','available','server','local:true','cloud']);
    const offline=ports({local:true,available:false});expect((await routeReviewedSpeech(local,offline.p))?.source).toBe('kokoro');expect(offline.order).toEqual(['browser','available','local:false']);
  });
  it('cloud-first uses one combined cache/synthesis request; local fallback only when supported',async()=>{
    const hit=ports({cloud:true});expect((await routeReviewedSpeech(cloud,hit.p))?.source).toBe('deepgram');expect(hit.order).toEqual(['browser','cloud']);
    const fail=ports({local:true});expect((await routeReviewedSpeech(cloud,fail.p))?.source).toBe('kokoro');expect(fail.order).toEqual(['browser','cloud','local:false']);
    const weak=ports({local:true});expect(await routeReviewedSpeech({prefer:'cloud',allowLocal:false},weak.p)).toBeNull();expect(weak.order).toEqual(['browser','cloud']);
  });
});
function fakeStorage(){
  const stores=new Map<string,Map<string,Response>>();
  const storage={open:async(name:string)=>{
    if(!stores.has(name))stores.set(name,new Map());const entries=stores.get(name)!;
    return {match:async(url:string)=>entries.get(url)?.clone(),put:async(url:string,value:Response)=>{entries.set(url,value.clone());},delete:async(url:string)=>entries.delete(url)};
  }} as unknown as CacheStorage;
  return {storage,stores};
}
describe('public-only persistent browser cache',()=>{
  it('reuses validated speech across cache instances, rejects stale fingerprint and corrupt bytes',async()=>{
    const {storage,stores}=fakeStorage(),first=new ReviewedSpeechCache('https://local.test',storage),wav=pcm();
    await first.put(part,'kokoro',wav);
    const second=new ReviewedSpeechCache('https://local.test',storage);
    expect(await second.read(part)).toEqual(wav);
    const entries=[...stores.values()][0]!,url=[...entries.keys()][0]!,res=entries.get(url)!;
    const wrong=new Headers(res.headers);wrong.set('x-ruko-fingerprint','old');
    entries.set(url,new Response(wav,{headers:wrong}));
    expect(await second.read(part)).toBeNull();expect(entries.size).toBe(0);
    await second.put(part,'deepgram',wav);
    const headers=entries.get(url)!.headers;
    entries.set(url,new Response(encodeKokoroWav(new Float32Array(4800).fill(.2)),{headers}));
    expect(await second.read(part)).toBeNull();
  });
  it('fails open to inference when cache unavailable, quota fails or bytes invalid',async()=>{
    const none=new ReviewedSpeechCache('https://local.test',undefined);
    await none.put(part,'deepgram',pcm());expect(await none.read(part)).toBeNull();
    const {storage,stores}=fakeStorage();const c=new ReviewedSpeechCache('https://local.test',storage);
    await c.put(part,'kokoro',new ArrayBuffer(44));expect(stores.size).toBe(0);
    const denied={open:async()=>{throw Error('quota');}} as unknown as CacheStorage;
    await new ReviewedSpeechCache('https://local.test',denied).put(part,'kokoro',pcm());
    expect(await new ReviewedSpeechCache('https://local.test',denied).read(part)).toBeNull();
  });
  it('model cache verifies pinned bytes on every read and rejects incorrect digest/size',async()=>{
    const {storage}=fakeStorage(),data=new Uint8Array([1,2,3,4]).buffer,digest=await sha256(data);
    const url='https://local.test/kokoro/model.onnx';
    await new VerifiedModelCache(storage).put(url,data,digest);
    const reader=new VerifiedModelCache(storage);
    expect(await reader.read(url,4,digest)).toEqual(data);
    expect(await reader.read(url,3,digest)).toBeNull();
    await reader.put(url,data,digest);
    expect(await reader.read(url,4,'0'.repeat(64))).toBeNull();
  });
});
