import { AudioController } from './controller';
import type { AudioStatus,MediaPort } from './controller';
import type { ClipId } from '../content/contracts';
import { SPOKEN_SEGMENTS } from '../content/audio';
import type { OperationToken } from '../app/incident';
import { KOKORO_MAX_SAMPLES } from './kokoro-assets';
import { parseKokoroRequest } from './kokoro-contract';
export type WorkerPort=Pick<Worker,'postMessage'|'terminate'|'onmessage'|'onerror'|'onmessageerror'>;
type UrlPort={createObjectURL:(blob:Blob)=>string;revokeObjectURL:(url:string)=>void};
type Part={clip:ClipId;segment:number};
const DEADLINE=8000;
const IDLE_TTL=30000;
const WARMUP_DEADLINE=30000;
/** One active inference, one prefetched sentence, one media element. Hard stop
 * always destroys worker/session/cache. A silent startup session or normal completion may stay warm. */
export class KokoroPlayback{
  private generation=0;
  private worker:WorkerPort|null=null;
  private timer:ReturnType<typeof setTimeout>|null=null;
  private idleTimer:ReturnType<typeof setTimeout>|null=null;
  private url:string|undefined;
  private queue:Part[]=[];
  private ready:{part:Part;wav:ArrayBuffer}|null=null;
  private pending=false;
  private warming=false;
  private prewarmed=false;
  private firstDeadline=0;
  private playing=false;
  private active:()=>boolean=()=>false;
  private token:OperationToken|null=null;
  private readonly media:AudioController;
  constructor(media:MediaPort,private readonly status:(value:AudioStatus)=>void,
    private readonly createWorker:()=>WorkerPort,private readonly urls:UrlPort=URL){
    this.media=new AudioController(media,()=>this.url,value=>{
      if(value==='idle'&&this.active()){this.playing=false;this.release();this.pump();}
      else if(value==='failed')this.fail();
      else if(this.active())this.status(value);
    });
  }
  private release(){if(this.url){this.urls.revokeObjectURL(this.url);this.url=undefined;}}
  private clearTimer(){if(this.timer!==null){clearTimeout(this.timer);this.timer=null;}}
  private clearIdle(){if(this.idleTimer!==null){clearTimeout(this.idleTimer);this.idleTimer=null;}}
  stop(notify=true){
    this.generation++;this.active=()=>false;this.queue=[];this.token=null;this.ready=null;this.pending=false;this.playing=false;this.warming=false;this.prewarmed=false;this.firstDeadline=0;this.clearTimer();this.clearIdle();
    this.worker?.terminate();this.worker=null;this.media.stop(false);this.release();
    if(notify)this.status('idle');
  }
  /** May run before call confirmation: no media, no user data, no synthesis. */
  warmup(){
    if(this.worker)return;
    try{
      const worker=this.createWorker();this.worker=worker;this.warming=true;
      const fail=()=>{if(this.worker!==worker||!this.warming)return;if(this.token)this.fail();else this.stop(false);};
      worker.onmessage=event=>{
        if(this.worker!==worker||!this.warming)return;
        const raw=event.data as {warmup?:unknown}|null;
        if(!raw||Object.keys(raw).join(',')!=='warmup'){fail();return;}
        // An explicit initialization failure leaves a responsive worker.
        // An authorized hybrid request may still use the cloud; preserve
        // the existing first-sentence deadline, not a fresh budget.
        if(raw.warmup==='failed'&&this.token){this.warming=false;this.clearTimer();this.pump();return;}
        if(raw.warmup!=='ready'){fail();return;}
        this.warming=false;this.clearTimer();
        if(this.token){this.pump();return;}
        this.prewarmed=true;
        worker.onerror=()=>{if(this.worker===worker)this.stop(false);};
        worker.onmessageerror=()=>{if(this.worker===worker)this.stop(false);};
        this.idleTimer=setTimeout(()=>{if(this.worker===worker)this.stop(false);},IDLE_TTL);
      };
      worker.onerror=fail;worker.onmessageerror=fail;
      this.timer=setTimeout(fail,WARMUP_DEADLINE);
      worker.postMessage({kind:'warmup'});
    }catch{this.stop(false);}
  }
  /** Routine entry/capture can keep a silent, never-played startup session.
   * Any real playback or hard invalidation still uses stop(). */
  pauseForInput(){
    if(!this.token&&(this.warming||this.prewarmed))return;
    this.stop();
  }
  dispose(){this.stop(false);}
  private fail(){this.stop(false);this.status('failed');}
  private failInference(){
    // Do not cut off a safety sentence already audible just because its successor fails.
    if(!this.playing){this.fail();return;}
    this.clearTimer();this.pending=false;this.ready=null;this.queue=[];
    this.worker?.terminate();this.worker=null;
  }
  private finish(){
    this.generation++;this.active=()=>false;this.token=null;this.prewarmed=false;this.firstDeadline=0;this.clearTimer();this.clearIdle();
    const worker=this.worker;
    if(worker){
      worker.onmessage=null;worker.onerror=()=>{if(this.worker===worker)this.stop(false);};worker.onmessageerror=()=>{if(this.worker===worker)this.stop(false);};
      this.idleTimer=setTimeout(()=>{if(this.worker===worker)this.stop(false);},IDLE_TTL);
    }
    this.status('idle');
  }
  start(plan:readonly ClipId[],permitted:()=>boolean,token:OperationToken){
    // Reuse a silent startup session (including a pending initialization) or
    // normally completed idle worker, never interrupted speech.
    const waiting=this.warming&&!this.token;
    if(waiting){this.clearTimer();this.generation++;}
    else if(this.idleTimer!==null){this.clearIdle();this.generation++;}
    else this.stop(false);
    this.prewarmed=false;
    const generation=this.generation;
    this.active=()=>generation===this.generation&&permitted();this.token=token;this.queue=[...new Set(plan)].flatMap(clip=>SPOKEN_SEGMENTS[clip].map((_,segment)=>({clip,segment})));
    if(!this.active()||!this.queue.length){this.stop();return;}
    if(waiting){this.firstDeadline=Date.now()+DEADLINE;this.status('loading');this.timer=setTimeout(()=>this.fail(),DEADLINE);return;}
    try{this.worker??=this.createWorker();this.pump();}catch{this.fail();}
  }
  private pump(){
    if(!this.active()||!this.token){this.stop();return;}
    if(!this.worker){if(!this.playing)this.fail();return;}
    if(!this.playing&&this.ready){
      const {part,wav}=this.ready;this.ready=null;this.playing=true;
      const generation=this.generation;
      try{this.url=this.urls.createObjectURL(new Blob([wav],{type:'audio/wav'}));this.media.start([part.clip],()=>generation===this.generation&&this.active());}
      catch{this.fail();return;}
    }
    if(!this.active())return;
    if(this.pending||this.ready){if(!this.playing)this.status('loading');return;}
    const part=this.queue.shift();
    if(!part){if(!this.playing)this.finish();return;}
    this.request(part);
  }
  private request(part:Part){
    const worker=this.worker,token=this.token;
    if(!worker||!token){this.fail();return;}
    const generation=this.generation,request={...token,...part};
    const valid=()=>this.generation===generation&&this.worker===worker&&this.active();
    let settled=false;
    this.pending=true;
    const fail=()=>{if(valid()&&!settled){settled=true;this.failInference();}};
    worker.onmessage=event=>{
      if(!valid()||settled)return;
      const raw=event.data as {ok?:unknown;request?:unknown;wav?:unknown;progress?:unknown}|null;
      const returned=parseKokoroRequest(raw?.request);
      const same=Boolean(returned&&returned.clip===part.clip&&returned.segment===part.segment&&returned.sessionId===request.sessionId&&returned.revision===request.revision&&returned.generation===request.generation);
      if(same&&typeof raw?.progress==='string'&&['manifest','voice','model','ort-import','session','inputs','run','pcm','cache'].includes(raw.progress)&&Object.keys(raw).sort().join(',')==='progress,request')return;
      if(raw?.ok!==true||!same||!(raw.wav instanceof ArrayBuffer)||raw.wav.byteLength<44||raw.wav.byteLength>44+2*KOKORO_MAX_SAMPLES){fail();return;}
      const data=new DataView(raw.wav);
      if(data.getUint32(0)!==0x52494646||data.getUint32(8)!==0x57415645||data.getUint32(24,true)!==24000||data.getUint32(40,true)!==raw.wav.byteLength-44){fail();return;}
      settled=true;this.pending=false;this.clearTimer();this.ready={part,wav:raw.wav};this.pump();
    };
    worker.onerror=()=>{if(valid())this.failInference();};worker.onmessageerror=()=>{if(valid())this.failInference();};
    if(!this.playing)this.status('loading');
    const remaining=this.firstDeadline?Math.max(0,this.firstDeadline-Date.now()):DEADLINE;
    this.firstDeadline=0;
    if(!remaining){fail();return;}
    this.timer=setTimeout(fail,remaining);
    try{worker.postMessage(request);}catch{fail();}
  }
}
