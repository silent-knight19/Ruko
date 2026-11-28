import { describe,expect,it,vi } from 'vitest';
import { KokoroPlayback } from '../src/audio/kokoro-playback';
import type { WorkerPort } from '../src/audio/kokoro-playback';
import type { MediaPort,AudioStatus } from '../src/audio/controller';
import { parseTokenManifest,kokoroThreadCount } from '../src/audio/kokoro-runtime';
import { KOKORO_REVISION } from '../src/audio/kokoro-assets';
import { SPOKEN_COPY,SPOKEN_SEGMENTS,AUDIO_COPY } from '../src/content/audio';
import { encodeKokoroWav } from '../src/audio/kokoro-contract';
import { CLIP_IDS } from '../src/content/contracts';
class FakeMedia extends EventTarget{
  src='';currentSrc='';currentTime=0;ended=false;error:MediaError|null=null;plays:string[]=[];
  pause(){}load(){this.currentSrc=this.src;this.ended=false;}removeAttribute(){this.src='';}
  play(){this.plays.push(this.src);return Promise.resolve();}
  finish(){this.ended=true;this.dispatchEvent(new Event('ended'));}
}
class FakeWorker{
  onmessage:WorkerPort['onmessage']=null;onerror:WorkerPort['onerror']=null;onmessageerror:WorkerPort['onmessageerror']=null;
  requests:unknown[]=[];terminated=false;
  postMessage(value:unknown){this.requests.push(value);}
  terminate(){this.terminated=true;}
  respond(value:unknown){const callback=this.onmessage as ((event:MessageEvent)=>void)|null;callback?.(new MessageEvent('message',{data:value}));}
}
const token={sessionId:1,revision:4,generation:7};
function setup(){
  const media=new FakeMedia(),statuses:AudioStatus[]=[],workers:FakeWorker[]=[],revoked:string[]=[];let n=0,allowed=true;
  const c=new KokoroPlayback(media as MediaPort,v=>statuses.push(v),()=>{const w=new FakeWorker();workers.push(w);return w as unknown as WorkerPort;},{createObjectURL:()=> 'blob:local-'+(++n),revokeObjectURL:u=>revoked.push(u)});
  return {media,statuses,workers,revoked,c,gate:()=>allowed,block:()=>{allowed=false;}};
}
const wav=()=>encodeKokoroWav(new Float32Array([.1,-.1,.2]));
const manifest=()=>({version:2,revision:KOKORO_REVISION,voice:'hf_alpha',clips:Object.fromEntries(CLIP_IDS.map(id=>[id,{text:SPOKEN_COPY[id],segments:SPOKEN_SEGMENTS[id].map(text=>({text,tokens:[1,2]}))}]))});
describe('runtime-only Kokoro speech',()=>{
  it('uses at most four WASM threads only when the origin supports isolation',()=>{
    for(const cores of [1,2,4,8,16,NaN,Infinity,0,-1,2.5])expect(kokoroThreadCount(false,cores)).toBe(1);
    expect([1,2,3,4,8,16].map(n=>kokoroThreadCount(true,n))).toEqual([1,2,3,4,4,4]);
    for(const cores of [NaN,Infinity,0,-1,2.5])expect(kokoroThreadCount(true,cores)).toBe(1);
  });
  it('preserves exact display text while speaking Hindi acronyms, pauses and helpline digits',()=>{
    expect(AUDIO_COPY.route_loss).toContain('1930');
    expect(SPOKEN_COPY.route_loss).toContain('एक, नौ, तीन, शून्य');
    expect(SPOKEN_COPY.stop_first).toContain('ओ टी पी या पिन');
    expect(SPOKEN_COPY.play_payment).toContain('यू पी आई पिन');
    for(const id of CLIP_IDS){expect(SPOKEN_COPY[id]).toMatch(/\.$/);expect(SPOKEN_COPY[id]).not.toMatch(/1930|OTP|UPI|PIN|।/);}
    expect(SPOKEN_COPY.route_device).toContain('है, इंटरनेट');
    for(const id of CLIP_IDS)expect(SPOKEN_SEGMENTS[id].join(' ')).toBe(SPOKEN_COPY[id]);
    expect(SPOKEN_SEGMENTS.stop_first).toHaveLength(3);
    expect(SPOKEN_SEGMENTS.route_loss[0]).toContain('एक, नौ, तीन, शून्य');
  });
  it('accepts exactly the compiled text and bounded token rows for all 15 IDs',()=>{
    const m=manifest();expect(parseTokenManifest(m)).not.toBeNull();
    expect(parseTokenManifest({...m,voice:'arbitrary'})).toBeNull();
    expect(parseTokenManifest({...m,revision:'wrong'})).toBeNull();
    expect(parseTokenManifest({...m,clips:{...m.clips,stop_first:{text:'raw transcript',tokens:[1]}}})).toBeNull();
    expect(parseTokenManifest({...m,clips:{...m.clips,stop_first:{text:SPOKEN_COPY.stop_first,segments:SPOKEN_SEGMENTS.stop_first.map(text=>({text,tokens:[0]}))}}})).toBeNull();
  });
  it('sends only approved ID and ownership, speaks an ordered queue and revokes each WAV',async()=>{
    const s=setup();s.c.start(['route_device','route_loss','route_loss'],s.gate,token);
    const w=s.workers[0]!;expect(w.requests).toEqual([{...token,clip:'route_device',segment:0}]);expect(s.media.plays).toEqual([]);
    const expected=(['route_device','route_loss'] as const).flatMap(clip=>SPOKEN_SEGMENTS[clip].map((_,segment)=>({...token,clip,segment})));
    for(let i=0;i<expected.length;i++){
      expect(w.requests[i]).toEqual(expected[i]);
      w.respond({ok:true,request:w.requests[i],wav:wav()});await Promise.resolve();
      expect(s.media.plays.at(-1)).toBe('blob:local-'+(i+1));expect(s.statuses.at(-1)).toBe('playing');
      s.media.finish();expect(s.revoked.at(-1)).toBe('blob:local-'+(i+1));
    }
    expect(w.requests).toEqual(expected);expect(w.terminated).toBe(false);expect(s.statuses.at(-1)).toBe('idle');s.c.dispose();expect(w.terminated).toBe(true);
  });
  it('prefetches at most one sentence, plays in order, and reuses only a normally completed worker',async()=>{
    vi.useFakeTimers();
    try{
      const s=setup();s.c.start(['stop_first'],s.gate,token);
      const w=s.workers[0]!;
      w.respond({ok:true,request:w.requests[0],wav:wav()});await Promise.resolve();
      expect(w.requests).toHaveLength(2);expect(s.media.plays).toHaveLength(1);
      w.respond({ok:true,request:w.requests[1],wav:wav()});await Promise.resolve();
      expect(w.requests).toHaveLength(2);expect(s.media.plays).toHaveLength(1);
      s.media.finish();await Promise.resolve();
      expect(w.requests).toHaveLength(3);expect(s.media.plays).toHaveLength(2);
      w.respond({ok:true,request:w.requests[2],wav:wav()});
      s.media.finish();await Promise.resolve();s.media.finish();
      expect(s.media.plays).toHaveLength(3);expect(w.terminated).toBe(false);
      s.c.start(['verdict_ps'],s.gate,{...token,generation:8});
      expect(s.workers).toHaveLength(1);expect(w.requests.at(-1)).toEqual({...token,generation:8,clip:'verdict_ps',segment:0});
      w.respond({ok:true,request:w.requests.at(-1),wav:wav()});await Promise.resolve();s.media.finish();
      vi.advanceTimersByTime(30000);expect(w.terminated).toBe(true);
      s.c.start(['stop_first'],s.gate,{...token,generation:9});expect(s.workers).toHaveLength(2);
    }finally{vi.useRealTimers();}
  });
  it('does not interrupt an audible safety sentence on prefetch failure, then reports failure',async()=>{
    vi.useFakeTimers();
    try{
      const s=setup();s.c.start(['stop_first'],s.gate,token);const w=s.workers[0]!;
      w.respond({ok:true,request:w.requests[0],wav:wav()});await Promise.resolve();
      vi.advanceTimersByTime(8000);expect(w.terminated).toBe(true);expect(s.statuses.at(-1)).toBe('playing');
      s.media.finish();expect(s.statuses.at(-1)).toBe('failed');expect(s.media.plays).toHaveLength(1);
    }finally{vi.useRealTimers();}
  });
  it('hard stop clears prefetched audio and an idle worker',async()=>{
    const s=setup();s.c.start(['stop_first'],s.gate,token);const w=s.workers[0]!;
    w.respond({ok:true,request:w.requests[0],wav:wav()});await Promise.resolve();
    w.respond({ok:true,request:w.requests[1],wav:wav()});s.c.stop();s.media.finish();
    expect(w.terminated).toBe(true);expect(s.media.plays).toHaveLength(1);expect(s.revoked).toEqual(['blob:local-1']);
    s.c.start(['verdict_ps'],s.gate,token);const x=s.workers[1]!;
    x.respond({ok:true,request:x.requests[0],wav:wav()});await Promise.resolve();s.media.finish();s.c.stop();
    expect(x.terminated).toBe(true);
  });
  it('does not synthesize before the call gate and drops cancelled or superseded worker responses',()=>{
    const s=setup();s.block();s.c.start(['stop_first'],s.gate,token);expect(s.workers).toHaveLength(0);
    const x=setup();x.c.start(['stop_first'],x.gate,token);
    const old=x.workers[0]!;x.c.start(['route_loss'],x.gate,{...token,generation:8});
    old.respond({ok:true,request:old.requests[0],wav:wav()});expect(old.terminated).toBe(true);expect(x.media.plays).toEqual([]);
    x.c.stop();x.workers[1]!.respond({ok:true,request:x.workers[1]!.requests[0],wav:wav()});expect(x.media.plays).toEqual([]);
  });
  it('fails closed on incorrect request, malformed WAV or bounded timeout',()=>{
    vi.useFakeTimers();
    try{
      const s=setup();s.c.start(['stop_first'],s.gate,token);const w=s.workers[0]!;
      w.respond({ok:true,request:{...token,clip:'stop_first',segment:1},wav:wav()});
      expect(s.statuses.at(-1)).toBe('failed');expect(w.terminated).toBe(true);
      s.c.start(['stop_first'],s.gate,token);const x=s.workers[1]!;
      x.respond({ok:true,request:x.requests[0],wav:new ArrayBuffer(50)});expect(s.statuses.at(-1)).toBe('failed');
      s.c.start(['stop_first'],s.gate,token);vi.advanceTimersByTime(8000);expect(s.statuses.at(-1)).toBe('failed');expect(s.workers[2]!.terminated).toBe(true);
      expect(s.media.plays).toEqual([]);
    }finally{vi.useRealTimers();}
  });
});

describe('silent startup warm-up',()=>{
  it('prepares only the model, survives routine entry and reuses the same worker after explicit permission',()=>{
    const s=setup();s.c.warmup();s.c.warmup();const w=s.workers[0]!;
    expect(s.workers).toHaveLength(1);expect(w.requests).toEqual([{kind:'warmup'}]);expect(s.media.plays).toEqual([]);
    w.respond({warmup:'ready'});s.c.pauseForInput();
    expect(w.terminated).toBe(false);expect(s.statuses).toEqual([]);
    s.c.start(['stop_first'],s.gate,token);
    expect(s.workers).toHaveLength(1);expect(w.requests.at(-1)).toEqual({...token,clip:'stop_first',segment:0});
    expect(s.media.plays).toEqual([]);s.c.dispose();
  });
  it('promotes a pending warm-up without a second worker or extending the eight-second deadline',()=>{
    vi.useFakeTimers();
    try{
      const s=setup();s.c.warmup();const w=s.workers[0]!;
      s.c.pauseForInput();s.c.start(['stop_first'],s.gate,token);
      expect(w.requests).toEqual([{kind:'warmup'}]);expect(s.workers).toHaveLength(1);
      vi.advanceTimersByTime(6000);w.respond({warmup:'ready'});
      expect(w.requests.at(-1)).toEqual({...token,clip:'stop_first',segment:0});
      vi.advanceTimersByTime(2000);expect(w.terminated).toBe(true);expect(s.statuses.at(-1)).toBe('failed');expect(s.media.plays).toEqual([]);
    }finally{vi.useRealTimers();}
  });
  it('hard stop, denied permission, or stale warm-up cannot synthesize',()=>{
    const s=setup();s.c.warmup();const w=s.workers[0]!;const late=w.onmessage as (event:MessageEvent)=>void;
    s.c.stop();late(new MessageEvent('message',{data:{warmup:'ready'}}));
    expect(w.terminated).toBe(true);expect(s.media.plays).toEqual([]);
    s.c.warmup();s.block();s.c.start(['stop_first'],s.gate,token);
    expect(s.workers[1]!.requests).toEqual([{kind:'warmup'}]);expect(s.workers[1]!.terminated).toBe(true);expect(s.media.plays).toEqual([]);
  });
  it('bounds idle model retention and silently falls back after background failure or timeout',()=>{
    vi.useFakeTimers();
    try{
      const s=setup();s.c.warmup();const w=s.workers[0]!;vi.advanceTimersByTime(30000);
      expect(w.terminated).toBe(true);expect(s.statuses).toEqual([]);
      s.c.warmup();const ready=s.workers[1]!;ready.respond({warmup:'ready'});vi.advanceTimersByTime(30000);
      expect(ready.terminated).toBe(true);expect(s.media.plays).toEqual([]);
      s.c.warmup();const failed=s.workers[2]!;failed.respond({warmup:'failed'});expect(failed.terminated).toBe(true);
      s.c.start(['stop_first'],s.gate,token);expect(s.workers[3]!.requests).toEqual([{...token,clip:'stop_first',segment:0}]);s.c.dispose();
    }finally{vi.useRealTimers();}
  });
});

describe('hybrid warm-up failure',()=>{
  it('allows an authorized worker request to fall back without extending its deadline',()=>{
    vi.useFakeTimers();
    try{
      const s=setup();s.c.warmup();const w=s.workers[0]!;
      s.c.start(['stop_first'],s.gate,token);
      vi.advanceTimersByTime(6000);
      w.respond({warmup:'failed'});
      expect(w.requests[1]).toEqual({...token,clip:'stop_first',segment:0});
      vi.advanceTimersByTime(2000);
      expect(w.terminated).toBe(true);expect(s.statuses.at(-1)).toBe('failed');
    }finally{vi.useRealTimers();}
  });
});
