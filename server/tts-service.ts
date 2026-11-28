import { DEEPGRAM_URL,parseSpeechPart,readSpeechWav,canonicalSpeechWav,boundedCloud } from '../src/audio/deepgram';
import { SPOKEN_SEGMENTS } from '../src/content/audio';
export interface SpeechCache{
  read(key:string):Promise<ArrayBuffer|null>;
  reserve(key:string):Promise<boolean>;
  put(key:string,wav:ArrayBuffer):Promise<void>;
}
type Config={enabled:boolean;key:string;cache:SpeechCache};
const PROVIDER_DEADLINE=1200;
async function contentKey(text:string){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(DEEPGRAM_URL+'\n'+text));
  return Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join('');
}
/** Fixed reviewed content only. Persistent cache reservation before charge;
 * one upstream request at a time, and no unbounded queue or retries. */
export function createTtsService(config:Config,transport:typeof fetch=fetch,clock=()=>Date.now()){
  let active=false,blockedUntil=0;
  const pending=new Map<string,Promise<ArrayBuffer|null>>();
  function enabled(){return config.enabled;}
  function canSynthesize(){return /^[!-~]{1,512}$/.test(config.key);}
  async function run(value:unknown,signal:AbortSignal,cacheOnly=false):Promise<ArrayBuffer|null>{
    const part=parseSpeechPart(value);
    if(!part||!enabled()||signal.aborted)return null;
    const text=SPOKEN_SEGMENTS[part.clip][part.segment]!;
    try{
      const key=await contentKey(text);
      const existing=await config.cache.read(key);
      if(signal.aborted)return null;
      if(existing){const valid=canonicalSpeechWav(existing);if(valid)return valid;}
      if(cacheOnly||!canSynthesize())return null;
      const inFlight=pending.get(key);
      // Do not start new work for a concurrent cache miss, even for a different clip.
      if(inFlight)return null;
      if(active||clock()<blockedUntil)return null;
      active=true;
      const work=(async()=>{
        try{
          if(signal.aborted||!await config.cache.reserve(key)||signal.aborted)return null;
          const wav=await boundedCloud(async upstream=>{
            const response=await transport(DEEPGRAM_URL,{method:'POST',headers:{authorization:'Token '+config.key,'content-type':'application/json',accept:'audio/wav'},body:JSON.stringify({text}),redirect:'error',signal:upstream});
            if(upstream.aborted){void response.body?.cancel().catch(()=>{});return null;}
            return readSpeechWav(response);
          },PROVIDER_DEADLINE,signal);
          if(!wav){blockedUntil=clock()+60000;return null;}
          await config.cache.put(key,wav);
          return signal.aborted?null:wav;
        }catch{blockedUntil=clock()+60000;return null;}
        finally{active=false;pending.delete(key);}
      })();
      pending.set(key,work);
      return await work;
    }catch{return null;}
  }
  return {enabled,run};
}
