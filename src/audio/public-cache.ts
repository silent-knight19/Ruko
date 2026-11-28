import { canonicalSpeechWav,boundedCloud,DEEPGRAM_URL,parseSpeechPart } from './deepgram';
import type { SpeechPart } from './deepgram';
import { SPOKEN_SEGMENTS } from '../content/audio';
import { KOKORO_REVISION,KOKORO_ASSETS } from './kokoro-assets';
const AUDIO_CACHE='ruko-public-reviewed-audio-v1',MODEL_CACHE='ruko-verified-model-v1';
const LOCAL_VERSION=KOKORO_REVISION+':'+KOKORO_ASSETS[0].sha256+':'+KOKORO_ASSETS[1].sha256+':hf_alpha:0.95:pcm24k:manifest2';
export type SpeechEngine='kokoro'|'deepgram';
export async function speechFingerprint(part:SpeechPart,engine:SpeechEngine):Promise<string>{
  const text=SPOKEN_SEGMENTS[part.clip][part.segment]!;
  return sha256(new TextEncoder().encode(JSON.stringify([engine,engine==='kokoro'?LOCAL_VERSION:DEEPGRAM_URL,text])).buffer);
}
export async function sha256(bytes:ArrayBuffer):Promise<string>{
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(b=>b.toString(16).padStart(2,'0')).join('');
}
function slot(origin:string,part:SpeechPart){return new URL('/_ruko_cache/audio/'+part.clip+'/'+part.segment,origin).href;}
/** One slot per compiled sentence. No transcript or runtime-generated text keys.
 * Cache Storage can be unavailable/evicted; every operation is best effort. */
export class ReviewedSpeechCache{
  constructor(private readonly origin:string,private readonly storage:CacheStorage|undefined){}
  async read(part:SpeechPart):Promise<ArrayBuffer|null>{
    if(!this.storage||!parseSpeechPart(part))return null;
    return boundedCloud(async()=>{
      const cache=await this.storage!.open(AUDIO_CACHE),url=slot(this.origin,part),res=await cache.match(url);
      if(!res)return null;
      const engine=res.headers.get('x-ruko-engine');
      if((engine!=='kokoro'&&engine!=='deepgram')||res.headers.get('x-ruko-fingerprint')!==await speechFingerprint(part,engine)){await cache.delete(url);return null;}
      // Stored responses are created solely from bounded, canonicalized bytes.
      const size=Number(res.headers.get('content-length'));
      if(!Number.isInteger(size)||size<44||size>1440044){await cache.delete(url);return null;}
      const bytes=await res.arrayBuffer();
      const wav=bytes.byteLength===size&&res.headers.get('x-ruko-sha256')===await sha256(bytes)?canonicalSpeechWav(bytes):null;
      if(!wav)await cache.delete(url);
      return wav;
    },250);
  }
  async put(part:SpeechPart,engine:SpeechEngine,bytes:ArrayBuffer):Promise<void>{
    if(!this.storage||!parseSpeechPart(part))return;
    try{
      const wav=canonicalSpeechWav(bytes);if(!wav)return;
      const fingerprint=await speechFingerprint(part,engine),hash=await sha256(wav),cache=await this.storage.open(AUDIO_CACHE);
      await cache.put(slot(this.origin,part),new Response(wav,{headers:{'content-type':'audio/wav','content-length':String(wav.byteLength),'x-ruko-engine':engine,'x-ruko-fingerprint':fingerprint,'x-ruko-sha256':hash}}));
    }catch{/* quota, disabled storage or interrupted write: playback is independent */}
  }
}
/** Persist only the two pinned model/voice files; always recheck SHA-256. */
export class VerifiedModelCache{
  constructor(private readonly storage:CacheStorage|undefined){}
  async read(url:string,max:number,digest:string):Promise<ArrayBuffer|null>{
    if(!this.storage)return null;
    return boundedCloud(async()=>{
      const cache=await this.storage!.open(MODEL_CACHE),res=await cache.match(url);
      if(!res)return null;
      const size=Number(res.headers.get('content-length'));
      if(!Number.isSafeInteger(size)||size<=0||size>max||res.headers.get('x-ruko-sha256')!==digest){await cache.delete(url);return null;}
      const bytes=await res.arrayBuffer();
      if(bytes.byteLength!==size||await sha256(bytes)!==digest){await cache.delete(url);return null;}
      return bytes;
    },2500);
  }
  async put(url:string,bytes:ArrayBuffer,digest:string):Promise<void>{
    if(!this.storage)return;
    try{const cache=await this.storage.open(MODEL_CACHE);
      await cache.put(url,new Response(bytes,{headers:{'content-length':String(bytes.byteLength),'x-ruko-sha256':digest}}));
    }catch{/* best effort; storage cannot delay playback */}
  }
}
export function browserCacheStorage():CacheStorage|undefined{try{return typeof caches==='undefined'?undefined:caches;}catch{return undefined;}}
