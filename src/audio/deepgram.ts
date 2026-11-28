import { CLIP_IDS } from '../content/contracts';
import type { ClipId } from '../content/contracts';
import { SPOKEN_SEGMENTS } from '../content/audio';
import { KOKORO_MAX_SAMPLES } from './kokoro-assets';
export type SpeechPart=Readonly<{clip:ClipId;segment:number}>;
export const MAX_WAV_BYTES=44+KOKORO_MAX_SAMPLES*2;
export const CLOUD_DEADLINE_MS=1500;
export const DEEPGRAM_MODEL='flux-anjali-hi';
export const DEEPGRAM_URL='https://api.in.deepgram.com/v2/speak?model='+DEEPGRAM_MODEL+'&encoding=linear16&container=wav&sample_rate=24000&mip_opt_out=true';
export function parseSpeechPart(value:unknown):SpeechPart|null{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='clip,segment')return null;
  const {clip,segment}=value as Record<string,unknown>;
  if(typeof clip!=='string'||!CLIP_IDS.some(id=>id===clip)||typeof segment!=='number'||!Number.isSafeInteger(segment)||segment<0||segment>=SPOKEN_SEGMENTS[clip as ClipId].length)return null;
  return {clip:clip as ClipId,segment};
}
/** Validate full RIFF/PCM before playback, canonicalize metadata chunks away. */
export function canonicalSpeechWav(bytes:ArrayBuffer):ArrayBuffer|null{
  if(bytes.byteLength<44||bytes.byteLength>MAX_WAV_BYTES+4096)return null;
  const v=new DataView(bytes);
  if(v.getUint32(0)!==0x52494646||v.getUint32(4,true)!==bytes.byteLength-8||v.getUint32(8)!==0x57415645)return null;
  let fmt=false,dataOffset=0,dataSize=0;
  for(let offset=12;offset<bytes.byteLength;){
    if(offset+8>bytes.byteLength)return null;
    const tag=v.getUint32(offset),size=v.getUint32(offset+4,true),start=offset+8,end=start+size;
    if(end>bytes.byteLength||end+(size%2)>bytes.byteLength)return null;
    if(tag===0x666d7420){
      if(fmt||size<16||v.getUint16(start,true)!==1||v.getUint16(start+2,true)!==1||
        v.getUint32(start+4,true)!==24000||v.getUint32(start+8,true)!==48000||
        v.getUint16(start+12,true)!==2||v.getUint16(start+14,true)!==16)return null;
      fmt=true;
    }else if(tag===0x64617461){
      if(dataOffset||size<4800||size%2||size>KOKORO_MAX_SAMPLES*2)return null;
      dataOffset=start;dataSize=size;
    }
    offset=end+(size%2);
  }
  if(!fmt||!dataOffset)return null;
  const pcm=new Uint8Array(bytes,dataOffset,dataSize);
  if(!pcm.some(b=>b!==0))return null;
  const result=new ArrayBuffer(44+dataSize),out=new DataView(result);
  out.setUint32(0,0x52494646);out.setUint32(4,result.byteLength-8,true);out.setUint32(8,0x57415645);
  out.setUint32(12,0x666d7420);out.setUint32(16,16,true);out.setUint16(20,1,true);out.setUint16(22,1,true);
  out.setUint32(24,24000,true);out.setUint32(28,48000,true);out.setUint16(32,2,true);out.setUint16(34,16,true);
  out.setUint32(36,0x64617461);out.setUint32(40,dataSize,true);new Uint8Array(result,44).set(pcm);
  return result;
}
export async function readSpeechWav(response:Response):Promise<ArrayBuffer|null>{
  if(!response.ok||response.redirected||!response.body||!/^audio\/(?:wav|wave|x-wav|vnd\.wave)(?:;|$)/i.test(response.headers.get('content-type')??'')){
    void response.body?.cancel().catch(()=>{});return null;
  }
  const declared=response.headers.get('content-length'),max=MAX_WAV_BYTES+4096;
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>max)){void response.body.cancel().catch(()=>{});return null;}
  const reader=response.body.getReader(),chunks:Uint8Array[]=[];let size=0;
  try{
    for(;;){const item=await reader.read();if(item.done)break;size+=item.value.byteLength;if(size>max)return null;chunks.push(item.value);}
    if(declared!==null&&size!==Number(declared))return null;
    const all=new Uint8Array(size);let offset=0;
    for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.byteLength;}
    return canonicalSpeechWav(all.buffer);
  }finally{void reader.cancel().catch(()=>{});reader.releaseLock();}
}
/** One cloud attempt with a hard wall-clock limit; no late audio can win. */
export async function boundedCloud<T>(work:(signal:AbortSignal)=>Promise<T>,ms:number,parent?:AbortSignal):Promise<T|null>{
  if(parent?.aborted)return null;
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
  const abort=()=>controller.abort();
  parent?.addEventListener('abort',abort,{once:true});
  try{
    const cancelled=new Promise<null>(resolve=>controller.signal.addEventListener('abort',()=>resolve(null),{once:true}));
    timer=setTimeout(abort,ms);
    const result=await Promise.race([work(controller.signal).catch(()=>null),cancelled]);
    return controller.signal.aborted?null:result;
  }catch{return null;}
  finally{if(timer!==undefined)clearTimeout(timer);parent?.removeEventListener('abort',abort);controller.abort();}
}
/** Worker-local failover: one provider failure disables cloud for this worker.
 * Every subsequent sentence uses the already warm local engine. */
export async function speechCloudAvailable(transport:typeof fetch=fetch,parent?:AbortSignal):Promise<boolean>{
  const result=await boundedCloud(async signal=>{
    const response=await transport('/api/tts/capabilities',{signal,redirect:'error',credentials:'omit',cache:'no-store'});
    if(!response.ok||response.redirected||response.headers.get('content-length')!=='1'){void response.body?.cancel().catch(()=>{});return false;}
    return (await response.text())==='1';
  },500,parent);
  return result===true;
}
export class DeepgramFirst{
  private mode:'unknown'|'available'|'off'='unknown';
  constructor(private readonly transport:typeof fetch=fetch){}
  async available():Promise<boolean>{
    if(this.mode==='unknown')this.mode=await speechCloudAvailable(this.transport)?'available':'off';
    return this.mode==='available';
  }
  /** Read-only lookup. Never reserves or generates upstream audio. */
  async cached(part:SpeechPart):Promise<ArrayBuffer|null>{
    if(this.mode!=='available')return null;
    return boundedCloud(async signal=>{
      const response=await this.transport('/api/tts/cached',{signal,redirect:'error',credentials:'omit',cache:'no-store',method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(part)});
      if(signal.aborted){void response.body?.cancel().catch(()=>{});return null;}
      return readSpeechWav(response);
    },350);
  }
  async sentence(part:SpeechPart):Promise<ArrayBuffer|null>{
    if(this.mode==='off')return null;
    const wav=await boundedCloud(async signal=>{
      const options={signal,redirect:'error' as const,credentials:'omit' as const,cache:'no-store' as const};
      if(this.mode==='unknown'){
        const response=await this.transport('/api/tts/capabilities',options);
        // The gateway exposes a deliberately tiny, fixed one-byte response.
        if(!response.ok||response.redirected||response.headers.get('content-length')!=='1'){
          void response.body?.cancel().catch(()=>{});return null;
        }
        if(await response.text()!=='1')return null;
        if(signal.aborted)return null;
        this.mode='available';
      }
      const response=await this.transport('/api/tts/clip',{...options,method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(part)});
      if(signal.aborted){void response.body?.cancel().catch(()=>{});return null;}
      return readSpeechWav(response);
    },CLOUD_DEADLINE_MS);
    if(!wav)this.mode='off';
    return wav;
  }
}
