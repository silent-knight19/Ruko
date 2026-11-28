/** Conservative first-pass policy; hints are not a hardware benchmark.
 * No device profile or identifier is persisted or transmitted. */
export interface SpeechDeviceHints {
  readonly hardwareConcurrency?:number;
  readonly deviceMemory?:number;
  readonly userAgent?:string;
  readonly userAgentData?:{readonly mobile?:boolean};
  readonly connection?:{readonly saveData?:boolean;readonly effectiveType?:string};
}
export type SpeechDevicePolicy=Readonly<{prefer:'local'|'cloud';allowLocal:boolean}>;
export function speechDevicePolicy(hints:SpeechDeviceHints,assets:boolean,wasm:boolean,isolated:boolean):SpeechDevicePolicy{
  const memory=hints.deviceMemory,cores=hints.hardwareConcurrency??0;
  const knownMemory=typeof memory==='number'&&Number.isFinite(memory)&&memory>0;
  const mobile=hints.userAgentData?.mobile===true||/Android|iPhone|iPad|iPod|Mobile/i.test(hints.userAgent??'');
  const allowLocal=assets&&wasm&&(!knownMemory||memory!>=4);
  const constrained=hints.connection?.saveData===true||['slow-2g','2g','3g'].includes(hints.connection?.effectiveType??'');
  // Unknown mobile memory is not sufficient reason to pre-download 100+ MB.
  const capable=allowLocal&&isolated&&!constrained&&cores>=4&&(!mobile||(knownMemory&&memory!>=8&&cores>=8));
  return {prefer:capable?'local':'cloud',allowLocal};
}

export type RoutedSpeech={wav:ArrayBuffer;source:'browser'|'server'|'kokoro'|'deepgram'};
export interface SpeechPorts{
  browser:()=>Promise<ArrayBuffer|null>;
  cloudAvailable:()=>Promise<boolean>;
  server:()=>Promise<ArrayBuffer|null>;
  local:(cloudFallback:boolean)=>Promise<ArrayBuffer|null>;
  cloud:()=>Promise<ArrayBuffer|null>;
}
export async function routeReviewedSpeech(policy:SpeechDevicePolicy,ports:SpeechPorts):Promise<RoutedSpeech|null>{
  const browser=await ports.browser();if(browser)return {wav:browser,source:'browser'};
  if(policy.prefer==='local'){
    const available=await ports.cloudAvailable();
    if(available){const stored=await ports.server();if(stored)return {wav:stored,source:'server'};}
    if(policy.allowLocal){const wav=await ports.local(available);if(wav)return {wav,source:'kokoro'};}
    if(available){const wav=await ports.cloud();if(wav)return {wav,source:'deepgram'};}
  }else{
    // The cloud synthesis endpoint itself checks shared server storage first.
    const wav=await ports.cloud();if(wav)return {wav,source:'deepgram'};
    if(policy.allowLocal){const local=await ports.local(false);if(local)return {wav:local,source:'kokoro'};}
  }
  return null;
}
