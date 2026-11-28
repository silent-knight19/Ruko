import { CLIP_IDS } from '../content/contracts';
import type { ClipId } from '../content/contracts';
import { SPOKEN_COPY } from '../content/audio';
import { KOKORO_REVISION,KOKORO_MAX_TOKENS } from './kokoro-assets';

export interface TokenManifest {version:1;revision:string;voice:'hf_alpha';clips:Record<ClipId,{text:string;tokens:number[]}>}
export function parseTokenManifest(value:unknown):TokenManifest|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const m=value as Record<string,unknown>;
  if(Object.keys(m).sort().join(',')!=='clips,revision,version,voice'||m.version!==1||m.revision!==KOKORO_REVISION||m.voice!=='hf_alpha'||!m.clips||typeof m.clips!=='object'||Array.isArray(m.clips))return null;
  const clips=m.clips as Record<string,unknown>;
  if(Object.keys(clips).sort().join(',')!==[...CLIP_IDS].sort().join(','))return null;
  for(const id of CLIP_IDS){
    const raw=clips[id];if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
    const entry=raw as Record<string,unknown>;
    if(Object.keys(entry).sort().join(',')!=='text,tokens'||entry.text!==SPOKEN_COPY[id]||!Array.isArray(entry.tokens)||entry.tokens.length<1||entry.tokens.length>KOKORO_MAX_TOKENS||!Array.from(entry.tokens).every(n=>Number.isInteger(n)&&n>0&&n<=255))return null;
  }
  return m as unknown as TokenManifest;
}

/** Do not oversubscribe a mobile device; unsupported origins stay single-threaded. */
export function kokoroThreadCount(isolated:boolean,logicalCores:number):number{
  return isolated&&Number.isSafeInteger(logicalCores)&&logicalCores>0?Math.min(logicalCores,4):1;
}
