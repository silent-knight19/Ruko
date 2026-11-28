import { CLIP_IDS } from '../content/contracts';
import type { ClipId } from '../content/contracts';
import { SPOKEN_SEGMENTS } from '../content/audio';
import { KOKORO_MAX_SAMPLES,KOKORO_MAX_TOKENS,KOKORO_SAMPLE_RATE,KOKORO_STYLE_DIM } from './kokoro-assets';

export type KokoroRequest = Readonly<{clip:ClipId;segment:number;sessionId:number;revision:number;generation:number}>;

// The worker protocol cannot carry arbitrary text, evidence, destinations or voice URLs.
// All reviewed IDs, including urgent routes, may be synthesized. Written urgent guidance never waits.
export function parseKokoroRequest(value:unknown):KokoroRequest|null {
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const r=value as Record<string,unknown>;
  if(Object.keys(r).sort().join(',')!=='clip,generation,revision,segment,sessionId')return null;
  const {clip,segment,sessionId,revision,generation}=r;
  if(typeof clip!=='string'||!CLIP_IDS.some(id=>id===clip))return null;
  if(typeof sessionId!=='number'||!Number.isSafeInteger(sessionId)||sessionId<1||
    typeof revision!=='number'||!Number.isSafeInteger(revision)||revision<0||
    typeof generation!=='number'||!Number.isSafeInteger(generation)||generation<0)return null;
  if(typeof segment!=='number'||!Number.isSafeInteger(segment)||segment<0||segment>=SPOKEN_SEGMENTS[clip as ClipId].length)return null;
  return {clip:clip as ClipId,segment,sessionId,revision,generation};
}

/** Only compiled, reviewed manifest tokens may call this adapter. No text -> token conversion here. */
export function buildKokoroInputs(tokens:readonly number[],voiceBytes:ArrayBuffer){
  if(tokens.length<1||tokens.length>KOKORO_MAX_TOKENS||
    !Array.from(tokens).every(n=>Number.isInteger(n)&&n>0&&n<=255))throw Error('Invalid token sequence');
  const stride=KOKORO_STYLE_DIM*4;
  if(voiceBytes.byteLength%stride!==0||voiceBytes.byteLength>512*stride||
    voiceBytes.byteLength<(tokens.length+1)*stride)throw Error('Invalid voice style table');
  const view=new DataView(voiceBytes);
  const style=new Float32Array(KOKORO_STYLE_DIM);
  for(let i=0;i<style.length;i++){
    const v=view.getFloat32(tokens.length*stride+i*4,true);
    if(!Number.isFinite(v))throw Error('Invalid style sample');
    style[i]=v;
  }
  const inputIds=new BigInt64Array(tokens.length+2);
  tokens.forEach((n,i)=>{inputIds[i+1]=BigInt(n);});
  return {inputIds,style,speed:new Float32Array([0.95]),inputShape:[1,inputIds.length] as const,styleShape:[1,KOKORO_STYLE_DIM] as const};
}

/** Convert a bounded 24 kHz mono result to PCM16 WAV, with no persistence. */
export function encodeKokoroWav(samples:Float32Array):ArrayBuffer {
  if(!(samples instanceof Float32Array)||samples.length===0||samples.length>KOKORO_MAX_SAMPLES)throw Error('Invalid PCM length');
  const bytes=new ArrayBuffer(44+samples.length*2),view=new DataView(bytes);
  function tag(offset:number,text:string){for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i));}
  tag(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,KOKORO_SAMPLE_RATE,true);view.setUint32(28,KOKORO_SAMPLE_RATE*2,true);
  view.setUint16(32,2,true);view.setUint16(34,16,true);tag(36,'data');view.setUint32(40,samples.length*2,true);
  for(let i=0;i<samples.length;i++){
    const value=samples[i]!;
    if(!Number.isFinite(value))throw Error('Non-finite PCM');
    const clamped=Math.max(-1,Math.min(1,value));
    view.setInt16(44+i*2,Math.round(clamped*(clamped<0?32768:32767)),true);
  }
  return bytes;
}
