import { AudioController } from './controller';
import type { AudioStatus,MediaPort } from './controller';
import type { ClipId } from '../content/contracts';
import { SPOKEN_SEGMENTS } from '../content/audio';
import type { OperationToken } from '../app/incident';
import { KOKORO_MAX_SAMPLES } from './kokoro-assets';
import { parseKokoroRequest } from './kokoro-contract';
export type WorkerPort=Pick<Worker,'postMessage'|'terminate'|'onmessage'|'onerror'|'onmessageerror'>;
type UrlPort={createObjectURL:(blob:Blob)=>string;revokeObjectURL:(url:string)=>void};
const DEADLINE=8000;
export class KokoroPlayback{
  private generation=0;
  private worker:WorkerPort|null=null;
  private timer:ReturnType<typeof setTimeout>|null=null;
  private url:string|undefined;
  private queue:{clip:ClipId;segment:number}[]=[];
  private active:()=>boolean=()=>false;
  private token:OperationToken|null=null;
  private readonly media:AudioController;
  constructor(media:MediaPort,private readonly status:(value:AudioStatus)=>void,
    private readonly createWorker:()=>WorkerPort,private readonly urls:UrlPort=URL){
    this.media=new AudioController(media,()=>this.url,value=>{
      if(value==='idle'&&this.active()){this.release();this.next();}
      else if(value==='failed')this.fail();
      else if(this.active())this.status(value);
    });
  }
  private release(){if(this.url){this.urls.revokeObjectURL(this.url);this.url=undefined;}}
  private clearTimer(){if(this.timer!==null){clearTimeout(this.timer);this.timer=null;}}
  stop(notify=true){
    this.generation++;this.active=()=>false;this.queue=[];this.token=null;this.clearTimer();
    this.worker?.terminate();this.worker=null;this.media.stop(false);this.release();
    if(notify)this.status('idle');
  }
  dispose(){this.stop(false);}
  private fail(){this.stop(false);this.status('failed');}
  start(plan:readonly ClipId[],permitted:()=>boolean,token:OperationToken){
    this.stop(false);const generation=this.generation;
    this.active=()=>generation===this.generation&&permitted();this.token=token;this.queue=[...new Set(plan)].flatMap(clip=>SPOKEN_SEGMENTS[clip].map((_,segment)=>({clip,segment})));
    if(!this.active()||!this.queue.length){this.stop();return;}
    try{this.worker=this.createWorker();this.next();}catch{this.fail();}
  }
  private next(){
    if(!this.active()||!this.worker||!this.token){this.stop();return;}
    const part=this.queue.shift();if(!part){this.stop();return;}
    const {clip,segment}=part;
    const worker=this.worker,generation=this.generation,request={...this.token,clip,segment};
    const valid=()=>this.generation===generation&&this.worker===worker&&this.active();
    let settled=false;
    const fail=()=>{if(valid()&&!settled){settled=true;this.fail();}};
    worker.onmessage=event=>{
      if(!valid()||settled)return;
      const raw=event.data as {ok?:unknown;request?:unknown;wav?:unknown;progress?:unknown}|null;
      const returned=parseKokoroRequest(raw?.request);
      const same=Boolean(returned&&returned.clip===clip&&returned.segment===segment&&returned.sessionId===request.sessionId&&returned.revision===request.revision&&returned.generation===request.generation);
      if(same&&typeof raw?.progress==='string'&&['manifest','voice','model','ort-import','session','inputs','run','pcm'].includes(raw.progress)&&Object.keys(raw).sort().join(',')==='progress,request')return;
      if(raw?.ok!==true||!same||!(raw.wav instanceof ArrayBuffer)||raw.wav.byteLength<44||raw.wav.byteLength>44+2*KOKORO_MAX_SAMPLES){fail();return;}
      const data=new DataView(raw.wav);
      if(data.getUint32(0)!==0x52494646||data.getUint32(8)!==0x57415645||data.getUint32(24,true)!==24000||data.getUint32(40,true)!==raw.wav.byteLength-44){fail();return;}
      settled=true;this.clearTimer();
      try{this.url=this.urls.createObjectURL(new Blob([raw.wav],{type:'audio/wav'}));this.media.start([clip],valid);}
      catch{this.fail();}
    };
    worker.onerror=fail;worker.onmessageerror=fail;
    this.status('loading');this.timer=setTimeout(fail,DEADLINE);
    try{worker.postMessage(request);}catch{fail();}
  }
}
