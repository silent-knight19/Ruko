import { describe,it,expect,vi } from 'vitest';
import { canonicalSpeechWav,parseSpeechPart,DeepgramFirst,CLOUD_DEADLINE_MS,DEEPGRAM_URL } from '../src/audio/deepgram';
import { encodeKokoroWav } from '../src/audio/kokoro-contract';
import { createTtsService } from '../server/tts-service';
import type { SpeechCache } from '../server/tts-service';
import { SPOKEN_SEGMENTS } from '../src/content/audio';
const part={clip:'stop_first',segment:0} as const;
const wav=()=>encodeKokoroWav(new Float32Array(4800).fill(.1));
const audio=()=>new Response(wav(),{headers:{'content-type':'audio/wav'}});
const capability=()=>new Response('1',{headers:{'content-length':'1'}});
const signal=()=>new AbortController().signal;
function cache(){
  const entries=new Map<string,ArrayBuffer>();
  const c:SpeechCache={read:vi.fn(async key=>entries.get(key)??null),reserve:vi.fn(async()=>true),put:vi.fn(async(key,data)=>{entries.set(key,data);})};
  return c;
}
describe('reviewed speech data only',()=>{
  it('rejects arbitrary text, ownership fields, unknown clips and out-of-range segments',()=>{
    expect(parseSpeechPart(part)).toEqual(part);
    for(const v of [{...part,text:'private'},{...part,sessionId:1},{clip:'unknown',segment:0},{...part,segment:99},null])expect(parseSpeechPart(v)).toBeNull();
  });
  it('accepts only bounded non-silent 24kHz mono PCM WAV',()=>{
    expect(canonicalSpeechWav(wav())).toEqual(wav());
    const bad=wav();new DataView(bad).setUint32(24,16000,true);
    expect(canonicalSpeechWav(bad)).toBeNull();
    expect(canonicalSpeechWav(encodeKokoroWav(new Float32Array(4800)))).toBeNull();
    expect(canonicalSpeechWav(wav().slice(0,-2))).toBeNull();
  });
});
describe('Deepgram first, Kokoro fallback signal',()=>{
  it('retrieves approved sentence, never sends transcript or credentials',async()=>{
    const f=vi.fn<typeof fetch>().mockResolvedValueOnce(capability()).mockResolvedValueOnce(audio());
    expect(await new DeepgramFirst(f).sentence(part)).toEqual(wav());
    expect(f.mock.calls[1]?.[0]).toBe('/api/tts/clip');
    expect(JSON.parse(String(f.mock.calls[1]?.[1]?.body))).toEqual(part);
    expect(f.mock.calls[1]?.[1]?.credentials).toBe('omit');
  });
  it('returns null for disabled or invalid audio, and avoids additional cloud calls',async()=>{
    for(const response of [new Response('0',{headers:{'content-length':'1'}}),new Response('x',{status:503}),new Response('invalid',{headers:{'content-type':'audio/wav'}})]){
      const f=vi.fn<typeof fetch>().mockResolvedValueOnce(capability()).mockResolvedValueOnce(response);
      const engine=new DeepgramFirst(f);
      expect(await engine.sentence(part)).toBeNull();
      const count=f.mock.calls.length;expect(await engine.sentence({...part,segment:1})).toBeNull();expect(f.mock.calls).toHaveLength(count);
    }
  });
  it('enforces timeout even when transport ignores abort; no late result or repeated charge',async()=>{
    vi.useFakeTimers();
    try{
      let resolve!:(r:Response)=>void;
      const f=vi.fn<typeof fetch>().mockResolvedValueOnce(capability()).mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));
      const engine=new DeepgramFirst(f),pending=engine.sentence(part);
      await vi.advanceTimersByTimeAsync(CLOUD_DEADLINE_MS);
      expect(await pending).toBeNull();resolve(audio());
      expect(await engine.sentence(part)).toBeNull();expect(f).toHaveBeenCalledTimes(2);
    }finally{vi.useRealTimers();}
  });
});
describe('server-side persistent-cache contract',()=>{
  it('uses fixed model and text, reserves before charge, reuses same cached bytes across service instances without key',async()=>{
    const c=cache(),f=vi.fn<typeof fetch>().mockImplementation(async()=>audio());
    const first=createTtsService({enabled:true,key:'fake-key',cache:c},f);
    expect(await first.run(part,signal())).toEqual(wav());
    expect(f).toHaveBeenCalledTimes(1);expect(f.mock.calls[0]?.[0]).toBe(DEEPGRAM_URL);
    expect(JSON.parse(String(f.mock.calls[0]?.[1]?.body))).toEqual({text:SPOKEN_SEGMENTS.stop_first[0]});
    expect(c.reserve).toHaveBeenCalledTimes(1);expect(c.put).toHaveBeenCalledTimes(1);
    const second=createTtsService({enabled:true,key:'',cache:c},f);
    expect(await second.run(part,signal())).toEqual(wav());expect(f).toHaveBeenCalledTimes(1);
  });
  it('does not call provider when disabled, invalid, missing key or reservation denied',async()=>{
    const c=cache(),f=vi.fn<typeof fetch>();
    for(const cfg of [{enabled:false,key:'fake'},{enabled:true,key:''}]){
      expect(await createTtsService({...cfg,cache:c},f).run(part,signal())).toBeNull();
    }
    const svc=createTtsService({enabled:true,key:'fake',cache:{...c,reserve:async()=>false}},f);
    expect(await svc.run({...part,text:'secret'},signal())).toBeNull();
    expect(await svc.run(part,signal())).toBeNull();expect(f).not.toHaveBeenCalled();
  });
  it('bounds in-flight requests, does not cache invalid bytes, opens circuit on provider failure',async()=>{
    const c=cache();let release!:(r:Response)=>void;
    const f=vi.fn<typeof fetch>().mockImplementation(()=>new Promise(r=>{release=r;}));
    const svc=createTtsService({enabled:true,key:'fake',cache:c},f);
    const one=svc.run(part,signal());
    await vi.waitFor(()=>expect(f).toHaveBeenCalledTimes(1));
    expect(await svc.run(part,signal())).toBeNull();
    expect(await svc.run({...part,segment:1},signal())).toBeNull();
    release(new Response('bad',{status:429}));expect(await one).toBeNull();
    expect(await svc.run(part,signal())).toBeNull();expect(c.put).not.toHaveBeenCalled();expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('cache-only gateway route',()=>{
  it('never reserves or calls Deepgram on miss, but returns existing valid public speech',async()=>{
    const c=cache(),f=vi.fn<typeof fetch>().mockImplementation(async()=>audio()),svc=createTtsService({enabled:true,key:'fake',cache:c},f);
    expect(await svc.run(part,signal(),true)).toBeNull();
    expect(c.reserve).not.toHaveBeenCalled();expect(f).not.toHaveBeenCalled();
    expect(await svc.run(part,signal())).toEqual(wav());
    expect(await svc.run(part,signal(),true)).toEqual(wav());
    expect(f).toHaveBeenCalledTimes(1);expect(c.reserve).toHaveBeenCalledTimes(1);
  });
});
