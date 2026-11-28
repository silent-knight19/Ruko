import { buildKokoroInputs,encodeKokoroWav,parseKokoroRequest } from './kokoro-contract';
import { KOKORO_ASSETS,KOKORO_MAX_SAMPLES } from './kokoro-assets';
import { parseTokenManifest,kokoroThreadCount } from './kokoro-runtime';
import { DeepgramFirst } from './deepgram';
const cloud=new DeepgramFirst();
import type { TokenManifest } from './kokoro-runtime';
type Tensor={data:unknown;dims:readonly number[];dispose?:()=>void};
type Session={run:(feeds:Record<string,Tensor>)=>Promise<Record<string,Tensor>>;inputNames:readonly string[];outputNames:readonly string[]};
type Ort={env:{wasm:{numThreads:number;proxy:boolean;wasmPaths:string}};Tensor:new(type:string,data:BigInt64Array|Float32Array,dims:readonly number[])=>Tensor;InferenceSession:{create:(bytes:ArrayBuffer,options:{executionProviders:string[]})=>Promise<Session>}};
const scope=self as unknown as {location:Location;onmessage:((event:MessageEvent<unknown>)=>void)|null;postMessage:(message:unknown,transfer?:Transferable[])=>void};
const root=new URL('/kokoro/',scope.location.origin);
// Only fixed reviewed sentence WAVs; never retain ownership tokens or user data.
const cache=new Map<string,ArrayBuffer>();let cachedBytes=0;
const MAX_CACHE_BYTES=8*1024*1024,MAX_CACHE_ENTRIES=16;
function remember(key:string,wav:ArrayBuffer){
  while(cache.size>=MAX_CACHE_ENTRIES||cachedBytes+wav.byteLength>MAX_CACHE_BYTES){const first=cache.keys().next().value;if(first===undefined)return;cachedBytes-=cache.get(first)!.byteLength;cache.delete(first);}
  cache.set(key,wav);cachedBytes+=wav.byteLength;
}
let stage='manifest';
let initialized:Promise<{ort:Ort;session:Session;manifest:TokenManifest;voice:ArrayBuffer}>|null=null,busy=false;
async function read(name:string,maxBytes:number,digest?:string){
  const url=new URL(name,root),response=await fetch(url,{redirect:'error',credentials:'omit',cache:'no-store'});
  if(!response.ok||!response.body)throw Error('asset unavailable');
  const declared=Number(response.headers.get('content-length')||0);
  if(declared>maxBytes)throw Error('asset too large');
  const reader=response.body.getReader(),chunks:Uint8Array[]=[];let size=0;
  try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>maxBytes)throw Error('asset too large');chunks.push(r.value);}}
  finally{void reader.cancel().catch(()=>{});reader.releaseLock();}
  if(!size)throw Error('empty asset');
  const data=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
  if(digest){
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).map(b=>b.toString(16).padStart(2,'0')).join('');
    if(hash!==digest)throw Error('asset hash mismatch');
  }
  return data.buffer;
}
async function init(progress:(phase:string)=>void){
  progress('manifest');
  const manifest=parseTokenManifest(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await read('manifest.json',65536))));
  if(!manifest)throw Error('invalid speech manifest');
  progress('voice');
  const voice=await read('hf_alpha.bin',KOKORO_ASSETS[1].maxBytes,KOKORO_ASSETS[1].sha256);
  progress('model');
  const model=await read('model_quantized.onnx',KOKORO_ASSETS[0].maxBytes,KOKORO_ASSETS[0].sha256);
  progress('ort-import');
  const ort=await import(/* @vite-ignore */ new URL('ort.wasm.min.mjs',root).href) as Ort;
  ort.env.wasm.numThreads=kokoroThreadCount(self.crossOriginIsolated&&typeof SharedArrayBuffer==='function',navigator.hardwareConcurrency);ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths=root.href;
  progress('session');
  const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']});
  if([...session.inputNames].sort().join(',')!=='input_ids,speed,style'||session.outputNames.length!==1)throw Error('unexpected model shape');
  return {ort,session,manifest,voice};
}
scope.onmessage=async event=>{
  const raw=event.data;
  // Silent, fixed command: only prepare local assets/session, never synthesize
  // user text or emit audio. No recording/permission or provider access.
  if(raw&&typeof raw==='object'&&Object.keys(raw).length===1&&('kind' in raw)&&raw.kind==='warmup'){
    if(busy){scope.postMessage({warmup:'failed'});return;}
    busy=true;
    try{await(initialized??=init(()=>{}));scope.postMessage({warmup:'ready'});}
    catch{scope.postMessage({warmup:'failed'});}
    finally{busy=false;}
    return;
  }
  const request=parseKokoroRequest(raw);
  if(!request||busy){scope.postMessage({ok:false});return;}
  busy=true;
  const progress=(phase:string)=>{stage=phase;scope.postMessage({progress:phase,request});};
  try{
    const key=request.clip+':'+request.segment;
    const cached=cache.get(key);
    if(cached){progress('cache');const wav=cached.slice(0);scope.postMessage({ok:true,request,wav},[wav]);return;}
    const remote=await cloud.sentence({clip:request.clip,segment:request.segment});
    if(remote){remember(key,remote.slice(0));scope.postMessage({ok:true,request,wav:remote},[remote]);return;}
    const {ort,session,manifest,voice}=await(initialized??=init(progress));
    progress('inputs');
    const input=buildKokoroInputs(manifest.clips[request.clip].segments[request.segment]!.tokens,voice);
    const feeds={input_ids:new ort.Tensor('int64',input.inputIds,input.inputShape),style:new ort.Tensor('float32',input.style,input.styleShape),speed:new ort.Tensor('float32',input.speed,[1])};
    let outputs:Record<string,Tensor>={};
    try{
      progress('run');outputs=await session.run(feeds);
      progress('pcm');
      const audio=outputs[session.outputNames[0]!];
      if(!audio||!(audio.data instanceof Float32Array)||audio.data.length>KOKORO_MAX_SAMPLES||audio.data.length<2400)throw Error('invalid audio');
      const wav=encodeKokoroWav(audio.data);
      remember(key,wav.slice(0));
      scope.postMessage({ok:true,request,wav},[wav]);
    }finally{for(const t of [...Object.values(feeds),...Object.values(outputs)])t.dispose?.();}
  }catch{scope.postMessage({ok:false,request,stage});}
  finally{busy=false;}
};
